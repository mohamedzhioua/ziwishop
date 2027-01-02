import { once } from 'node:events'
import { connect } from 'node:tls'
import type { LoggerService } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { TestClock } from 'pg-boss'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { jobsOf } from '../src/jobs.js'
import { JOBS } from '../src/known-jobs.js'
import type { Language } from '../src/languages.js'
import { OrderRepository } from '../src/modules/order/order.repository.js'
import { StaffOrdersService } from '../src/modules/order/staff-orders.service.js'
import { WorkList } from '../src/work-list.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { selfSigned } from './support/certificate.js'
import { mailReceiver, opened, type MailReceiver } from './support/mail-receiver.js'
import { atCheckout, BUYER, giveRule, press, purchaseOf } from './support/purchase.js'

const MAIL_FROM = 'ZIWI <orders@shop.example>'
const SECOND = 1_000
/** A worker asks for jobs every two seconds. On a busy computer all takes longer. */
const SOON = { timeout: 15_000, interval: 100 }
/** Nobody listens there. */
const NOBODY = 'smtp://127.0.0.1:1'

/** What a reader sees: without the sign that has no width. */
const asSeen = (text: string) => text.replaceAll('\u200c', '')

/** Who waits for a row that somebody else holds. */
const WAITING = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`

/** The receiver answers so to one command, and as usual to every other. */
const says = (start: string, answer: string | null) => (command: string) =>
  command.startsWith(start) ? answer : undefined

describe('the e-mail of an order', { tags: ['database'] }, () => {
  const { url, ownUrl, pool } = useDatabase()
  let receiver: MailReceiver
  let app: NestFastifyApplication
  let ends: (() => Promise<unknown>)[]

  /** One more API on the same database, for the time of a test. */
  async function another(MAIL_URL: string) {
    const other = await startApp({ DATABASE_URL: url, MAIL_URL, MAIL_FROM })
    ends.push(() => other.close())
    return other
  }
  /** What the API logs from now on. */
  function logOf(api: NestFastifyApplication) {
    const lines: string[] = []
    const keep = (...words: unknown[]) => lines.push(words.map(String).join(' '))
    api.useLogger({ log: keep, warn: keep, error: keep } satisfies LoggerService)
    return () => lines.join('\n')
  }
  async function startList(clock?: TestClock) {
    const list = new WorkList(clock ? ownUrl : url, JOBS, clock)
    ends.push(async () => {
      await list.beforeApplicationShutdown()
      await list.onApplicationShutdown()
    })
    await list.start(jobsOf(app))
  }
  /** Does the job of this order, as the list of work does. */
  const send = (orderId: string, isLastTry = false, api = app) =>
    jobsOf(api)['send-order-email']({ orderId, shop: inject('ziwi') }, isLastTry)

  /** Somebody buys two coats, and types this. */
  async function bought(typed: Partial<typeof BUYER> = {}, language: Language = 'en') {
    const { buyer, opened } = await atCheckout(app, [['COAT-M', 2]], { language })
    const answer = await press(app, buyer, { ...purchaseOf(opened), ...typed }, { language })
    expect(answer.statusCode).toBe(200)
    const { number } = answer.json<{ number: string }>()
    const { rows } = await pool.query<{ id: string }>('SELECT id FROM "order" WHERE number = $1', [number])
    return { number, id: rows[0]!.id }
  }
  /** What the history says about its e-mail. */
  const became = async (orderId: string) => {
    const lines = `SELECT event FROM order_history WHERE order_id = $1 AND event LIKE 'mail%' ORDER BY id`
    return (await pool.query<{ event: string }>(lines, [orderId])).rows.map(({ event }) => event)
  }
  const jobs = async () => {
    const all = `SELECT state, data, output FROM pgboss.job WHERE name = 'send-order-email' ORDER BY created_on`
    return (await pool.query<{ state: string; data: object; output: object | null }>(all)).rows
  }
  /** The one e-mail that arrived. */
  const arrived = () => {
    expect(receiver.received).toHaveLength(1)
    return opened(receiver.received[0]!)
  }

  beforeAll(async () => {
    receiver = await mailReceiver()
    app = await startApp({ DATABASE_URL: url, MAIL_URL: receiver.url, MAIL_FROM })
    const variants = [{ size: 'M', code: 'COAT-M', prices: inEachCurrency(5900) }]
    const colours = [{ texts: { en: { name: 'Navy' }, ar: { name: 'كحلي' } }, variants }]
    await fillIn(app, plainProduct('Coat', { texts: { en: { name: 'Coat' }, ar: { name: 'معطف' } }, colours }), 500)
  })
  beforeEach(async () => {
    ends = []
    receiver.received.length = 0
    receiver.commands.length = 0
    receiver.answers = () => undefined
    receiver.thinksFor = 0
    // What a test before this one bought is no business of this one.
    await pool.query(`DELETE FROM pgboss.job WHERE name = 'send-order-email'`)
  })
  afterEach(async () => {
    vi.restoreAllMocks()
    app.useLogger(false)
    for (const end of ends.toReversed()) await end()
  })
  afterAll(async () => {
    await app.close()
    await receiver.close()
  })

  it(
    'goes out once for each order, to its buyer and in the language of the purchase',
    { timeout: 60_000 },
    async () => {
      const [english, arabic] = [await bought(), await bought({ email: 'sami@example.com' }, 'ar')]
      // The purchase only leaves a job behind, with an id and nothing else.
      expect(receiver.commands).toEqual([])
      const waiting = [english, arabic].map(({ id }) => ({
        state: 'created',
        data: { orderId: id, shop: inject('ziwi') },
        output: null,
      }))
      expect(await jobs()).toEqual(waiting)

      await startList()
      const states = async () => (await jobs()).map(({ state }) => state)
      await expect.poll(states, SOON).toEqual(['completed', 'completed'])
      expect([await became(english.id), await became(arabic.id)]).toEqual([['mail-sent'], ['mail-sent']])
      expect(receiver.received.map(({ to }) => to)).toEqual([[BUYER.email], ['sami@example.com']])

      const [one, two] = receiver.received.map(opened)
      expect(one!.header('subject')).toEqual([`Your order ${english.number}`])
      expect(one!.header('from')).toEqual([MAIL_FROM])
      expect(one!.header('to')).toEqual([BUYER.email])
      expect(one!.header('message-id')).toEqual([`<order.${english.id}@shop.example>`])
      expect(one!.html).toContain('<html lang="en" dir="ltr">')
      expect(two!.header('subject')).toEqual([`طلبك رقم ${arabic.number}`])
      expect(two!.html).toContain('<html lang="ar" dir="rtl">')
      // The page of an order, in its shop, in the country and the language of the purchase. Nothing else stands in the link.
      for (const [email, page] of [
        [one, 'http://localhost:3000/ziwi/tn/en/order'],
        [two, 'http://localhost:3000/ziwi/tn/ar/order'],
      ] as const) {
        expect(email!.html.match(/href="[^"]*"/g)).toEqual([`href="${page}"`])
        expect(email!.text.match(/http.*/g)).toEqual([page])
      }
      for (const read of [two!.html, two!.text]) {
        expect(read).toContain('معطف')
        expect(read).toContain('كحلي')
        expect(read).not.toContain('Coat')
      }
    },
  )

  it('is not sent for a purchase that was undone', async () => {
    const { press: again } = await atCheckout(app, [['COAT-M', 1]])
    // The job is written by then, and only at the very end the database says no.
    await pool.query(`CREATE FUNCTION never() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'never'; END $$`)
    await pool.query(`CREATE CONSTRAINT TRIGGER never AFTER INSERT ON payment DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION never()`)
    const failed = await again().finally(() => pool.query('DROP FUNCTION never CASCADE'))
    expect(failed.statusCode).toBe(500)
    expect(await jobs()).toEqual([])

    // The same press works once that is repaired, and a second one brings no second e-mail.
    expect([(await again()).statusCode, (await again()).statusCode]).toEqual([200, 200])
    expect(await jobs()).toHaveLength(1)
  })

  it('waits until the mail server is back, and no purchase waits with it', { timeout: 90_000 }, async () => {
    await receiver.goAway()
    try {
      const log = logOf(app)
      const clock = new TestClock()
      await startList(clock)
      const { id } = await bought()
      // The clock goes on while it looks: a list that was busy at one second comes again at the next.
      const state = async () => {
        await clock.tick(SECOND)
        return (await jobs())[0]?.state
      }
      await expect.poll(state, SOON).toBe('retry')
      expect(await became(id)).toEqual([])
      // Somebody else orders while it is down.
      const next = await bought()

      await receiver.comeBack()
      // Ten minutes of this clock would ask the database hundreds of times. So most of the wait is taken off the job itself.
      const sooner = `UPDATE pgboss.job SET start_after = start_after - interval '590 seconds'
        WHERE name = 'send-order-email' AND state = 'retry' AND start_after > pgboss.job_now() + interval '590 seconds'`
      expect((await pool.query(sooner)).rowCount).toBe(1)
      await clock.tick(15 * SECOND)
      await expect.poll(() => became(id), SOON).toEqual(['mail-sent'])
      await expect.poll(() => became(next.id), SOON).toEqual(['mail-sent'])
      expect(receiver.received).toHaveLength(2)
      expect(log()).toContain('The job send-order-email failed: ESOCKET')
    } finally {
      await receiver.goAway()
      await receiver.comeBack()
    }
  })

  it('is tried for a day, and then the history says that it was given up', async () => {
    const { times, apart } = JOBS['send-order-email'].tries
    expect((times - 1) * apart).toBe(24 * 60 * 60)

    const away = await another(NOBODY)
    const { id } = await bought()
    await expect(send(id, false, away)).rejects.toThrow('ESOCKET')
    expect(await became(id)).toEqual([])
    await expect(send(id, true, away)).rejects.toThrow('ESOCKET')
    expect(await became(id)).toEqual(['mail-given-up'])
    // Whoever comes later leaves it so.
    await send(id)
    expect([await became(id), receiver.received]).toEqual([['mail-given-up'], []])
  })

  it('is sent once when two APIs do its job at the same moment', async () => {
    const other = await another(receiver.url)
    const { id } = await bought()
    // The first one is in the middle of its e-mail when the other one begins.
    let second: Promise<void> | undefined
    receiver.answers = (command) => {
      if (command.startsWith('RCPT')) second ??= send(id, false, other)
      return undefined
    }
    // And it writes down that it is out only when the other one waits for it, or has sent a second one.
    const orders = app.get(OrderRepository, { strict: false })
    const write = orders.addEmailEvent.bind(orders)
    let haveMet = false
    vi.spyOn(orders, 'addEmailEvent').mockImplementationOnce(async (...line) => {
      const others = async () => (await pool.query(WAITING)).rows.length + receiver.received.length - 1
      await expect.poll(others, SOON).toBe(1)
      haveMet = true
      await write(...line)
    })
    await send(id)
    await second
    expect(haveMet).toBe(true)

    expect(receiver.received).toHaveLength(1)
    expect(await became(id)).toEqual(['mail-sent'])
    await send(id)
    expect(receiver.received).toHaveLength(1)
  })

  it('keeps no staff waiting who change the order while the mail server is slow', async () => {
    const { id } = await bought()
    receiver.answers = says('RCPT', null)
    const sending = send(id).catch((error: Error) => error.message)
    await expect.poll(() => receiver.commands.at(-1), SOON).toContain('RCPT')
    const staff = app.get(StaffOrdersService, { strict: false })
    expect((await staff.confirm([id], new Date())).refused).toEqual([])

    await receiver.goAway()
    await receiver.comeBack()
    expect(await sending).toMatch(/^E[A-Z]+$/)
  })

  it('is not sent again when the database cannot write at first that it went out', async () => {
    const { id } = await bought()
    const write = vi.spyOn(OrderRepository.prototype, 'addEmailEvent')
    write.mockRejectedValueOnce(new Error('the database is away'))
    await send(id)
    expect(write).toHaveBeenCalledTimes(2)
    expect([receiver.received.length, await became(id)]).toEqual([1, ['mail-sent']])
  })

  it('says that it was given up, also when the database cannot write that at first', async () => {
    const [last, off] = [await another(NOBODY), await another('')]
    const [failed, unsent] = [await bought(), await bought()]
    const write = vi.spyOn(OrderRepository.prototype, 'addEmailEvent')
    write.mockRejectedValueOnce(new Error('the database is away'))
    await expect(send(failed.id, true, last)).rejects.toThrow('ESOCKET')
    write.mockRejectedValueOnce(new Error('the database is away'))
    await send(unsent.id, false, off)
    expect([await became(failed.id), await became(unsent.id)]).toEqual([['mail-given-up'], ['mail-given-up']])
  })

  it('goes out once when the API is stopped while the mail server thinks', { timeout: 240_000 }, async () => {
    // Longer than pg-boss waits by itself for a job that has begun.
    receiver.thinksFor = 35_000
    const stopped = await startApp({ DATABASE_URL: url, MAIL_URL: receiver.url, MAIL_FROM })
    try {
      await stopped.get(WorkList).start(jobsOf(stopped))
      const { id } = await bought()
      await expect.poll(() => receiver.commands, SOON).toContain('DATA')
      await stopped.close()
      receiver.thinksFor = 0

      // The next API begins, at a time at which a job that failed is due again.
      await startList(new TestClock(Date.now() + 660 * SECOND))
      await expect.poll(async () => (await jobs())[0]?.state, SOON).toBe('completed')
      expect(await became(id)).toEqual(['mail-sent'])
      expect(receiver.received).toHaveLength(1)
    } finally {
      await receiver.goAway()
      await receiver.comeBack()
    }
  })

  it('goes to nobody without a mail server, and the order says so', async () => {
    const { id } = await bought()
    await send(id, false, await another(''))
    expect([await became(id), receiver.commands]).toEqual([['mail-given-up'], []])
  })

  it('goes to nobody once staff have cancelled the order, and leaves out "we will call" once they have called', async () => {
    const staff = app.get(StaffOrdersService, { strict: false })
    const [gone, called] = [await bought(), await bought()]
    await staff.cancel([gone.id], 'buyer-asked', new Date())
    await staff.confirm([called.id], new Date())
    await send(gone.id)
    expect([await became(gone.id), receiver.received]).toEqual([['mail-given-up'], []])

    await send(called.id)
    expect(arrived().text).not.toContain('We will call you')
  })

  it('has what the order cost when it was bought, also when the shop asks for more by now', async () => {
    await giveRule(pool, 'tn', { delivery: 7000, freeFrom: null, returnDays: 14, returnFee: 3500 })
    const { id } = await bought()
    await giveRule(pool, 'tn', { delivery: 9000, freeFrom: null, returnDays: 20 })
    await pool.query('UPDATE price SET amount = amount + 1000')
    try {
      await send(id)
    } finally {
      await pool.query('UPDATE price SET amount = amount - 1000')
      await giveRule(pool)
    }
    const { text } = arrived()
    // 177,000 of the smallest coin for a piece: `inEachCurrency`.
    expect(text).toMatch(/2 × \u2068TND\u00a0177\.000\u200e\u2069 = \u2068TND\u00a0354\.000\u200e\u2069/)
    expect(text).toMatch(/Delivery: \u2068TND\u00a07\.000/)
    expect(text).toMatch(/Total: \u2068TND\u00a0361\.000/)
    expect(text).toMatch(
      /You have 14 days from the day your parcel arrives to return a piece\. A return costs \u2068TND\u00a03\.500/,
    )
  })

  describe('when the mail server refuses', () => {
    const typed = { email: 'melanie@example.com', name: 'Mélanie Exemple' }
    // As if a server repeated what it was sent, also on a line that looks like a place in the code.
    const refusal = (code: string) => `${code}-${typed.name}\r\n${code}     at ${typed.name} <${typed.email}>`
    const TYPED = /example\.com|lanie|Exemple/

    it('the address, it is given up at once', { timeout: 60_000 }, async () => {
      receiver.answers = says('RCPT TO', '550 5.1.1 <melanie@example.com> Mélanie Exemple does not live here')
      const log = logOf(app)
      const { id } = await bought(typed)
      await startList()
      await expect.poll(async () => (await jobs())[0]?.output, SOON).toEqual({ code: 'EENVELOPE_550' })
      expect(await became(id)).toEqual(['mail-given-up'])
      expect(log()).toContain('The job send-order-email failed: EENVELOPE_550')
      expect(log()).toMatch(/at .*mailer/)
      // Neither the log nor the list of work repeats what the server said.
      expect(log()).not.toMatch(TYPED)
      expect(JSON.stringify(await jobs())).not.toMatch(TYPED)
    })

    it.each([
      ['the address for now only', 'RCPT TO', '451'],
      ['the sender', 'MAIL FROM', '550'],
      ['what is in it', 'CONTENT', '554'],
      ['every connection', 'GREETING', '554'],
    ])('%s, it is tried again, and nothing repeats what the server said', async (_, command, code) => {
      receiver.answers = says(command, refusal(code))
      const { id } = await bought(typed)
      const failed = await send(id).then(
        () => undefined,
        (error: Error) => error,
      )
      expect(failed!.message).toMatch(/^E[A-Z]+_\d{3}$/)
      expect(failed!.cause).toBeUndefined()
      expect(`${failed!.stack}${JSON.stringify(failed)}`).not.toMatch(TYPED)
      expect(await became(id)).toEqual([])

      receiver.answers = () => undefined
      await send(id)
      expect(await became(id)).toEqual(['mail-sent'])
    })

    it.each([
      '554 5.7.1 Relay access denied',
      '550 5.1.8 Sender address rejected',
      '550 5.4.5 Daily user sending limit exceeded',
      // Without the code of three numbers nobody can tell whom it is about.
      '550 relay not permitted',
      '530 Authentication required',
    ])(
      'at the address, but not because of the address (%s), it is tried again: somebody can repair that',
      async (answer) => {
        receiver.answers = says('RCPT TO', answer)
        const { id } = await bought()
        await expect(send(id)).rejects.toThrow('EENVELOPE_5')
        expect(await became(id)).toEqual([])
      },
    )

    it('an address with letters that it does not know, it is given up as for every other address', async () => {
      const email = 'mélanie@example.com'
      receiver.answers = (command) => (/^RCPT TO:.*é/.test(command) ? '553 5.1.3 only plain letters' : undefined)
      const { id } = await bought({ email })
      await expect(send(id)).rejects.toThrow('EENVELOPE_553')
      expect(receiver.commands).toContain(`RCPT TO:<${email}>`)
      expect(await became(id)).toEqual(['mail-given-up'])
    })
  })

  it('does not wait for ever for a mail server that says nothing', { timeout: 40_000 }, async () => {
    receiver.answers = says('GREETING', null)
    const { id } = await bought()
    const from = performance.now()
    await expect(send(id)).rejects.toThrow('ETIMEDOUT')
    // By itself Nodemailer waits for 30 seconds.
    expect(performance.now() - from).toBeLessThan(20_000)
  })

  it('tells no other machine an address without TLS', async () => {
    // It is this computer too, under an address that the API does not take for it.
    const elsewhere = await mailReceiver('127.0.0.2')
    ends.push(elsewhere.close)
    elsewhere.answers = says('STARTTLS', '502 not here')
    const { id } = await bought()
    await expect(send(id, false, await another(elsewhere.url))).rejects.toThrow('ETLS')
    expect(elsewhere.commands.filter((line) => /^(MAIL|RCPT|DATA)/.test(line))).toEqual([])
  })

  it('gives the name and the password to no server that cannot prove who it is', async () => {
    const certificate = selfSigned('127.0.0.2')
    const elsewhere = await mailReceiver('127.0.0.2', 0, certificate)
    ends.push(elsewhere.close)
    const { hostname, port } = new URL(elsewhere.url)
    // Nothing else is wrong with it: whoever trusts it gets through.
    const trusting = connect({ host: hostname, port: Number(port), ca: certificate.cert })
    await once(trusting, 'secureConnect')
    trusting.destroy()

    const { id } = await bought()
    const api = await another(`smtps://shop:p%40ss@${hostname}:${port}`)
    await expect(send(id, false, api)).rejects.toThrow('ESOCKET')
    expect([elsewhere.commands, elsewhere.received]).toEqual([[], []])
    expect(await became(id)).toEqual([])
  })

  describe('with a name and a password', () => {
    const withName = () => receiver.url.replace('//', '//shop%40ziwi:p%40s%25s@')

    it('signs in with them as they are, not as they stand in the address', async () => {
      receiver.answers = (command) => {
        if (command.startsWith('EHLO')) return '250-receiver\r\n250 AUTH PLAIN'
        return command.startsWith('AUTH') ? '235 yes' : undefined
      }
      const { id } = await bought()
      await send(id, false, await another(withName()))
      const signIns = receiver.commands.filter((command) => command.startsWith('AUTH'))
      expect(signIns.map((command) => Buffer.from(command.split(' ')[2]!, 'base64').toString())).toEqual([
        '\0shop@ziwi\0p@s%s',
      ])
      expect(await became(id)).toEqual(['mail-sent'])
    })

    it('sends nothing without a sign-in when the server offers none', async () => {
      receiver.answers = says('AUTH', '503 not here')
      const { id } = await bought()
      await expect(send(id, false, await another(withName()))).rejects.toThrow('EAUTH_503')
      expect(receiver.commands.filter((command) => /^(MAIL|RCPT)/.test(command))).toEqual([])
      expect(await became(id)).toEqual([])
    })
  })

  describe('takes what somebody typed for what it is', () => {
    it('a name with HTML in it is a name', async () => {
      const name = `<img src="x"> & 'co' <b>`
      const { id } = await bought({ name, town: '</table><script>1</script>' })
      await send(id)
      const { html, text } = arrived()
      expect(html).toContain('&#60;img src=&#34;x&#34;&#62; &#38; &#39;co&#39; &#60;b&#62;')
      expect(html).not.toMatch(/<img|<script|<b>/)
      expect(text).toContain(name)
    })

    it('a name with a line break in it stays on its line, and is in no header', async () => {
      const { id } = await bought()
      // No route takes such a name. It is there all the same.
      const name = 'Amal\r\nBcc: other@example.com\r\n\r\nTotal: 0'
      await pool.query('UPDATE order_address SET name = $2 WHERE order_id = $1', [id, name])
      await pool.query('UPDATE order_line SET name = $2 WHERE order_id = $1', [id, name])
      await send(id)
      expect(receiver.received[0]!.to).toEqual([BUYER.email])
      const { header, names, text } = arrived()
      expect(names).not.toContain('bcc')
      expect(names.flatMap(header).join('\n')).not.toMatch(/Amal|other@/)
      const oneLine = '\u2068Amal Bcc: other@example.com Total: 0\u2069'
      expect(
        asSeen(text)
          .split('\n')
          .filter((line) => line.includes('Bcc')),
      ).toEqual([`- ${oneLine}`, oneLine])
    })

    it('no name stands in the subject or in the greeting: anybody can type the address of a stranger', async () => {
      const name = 'win.example'
      const { id, number } = await bought({ name })
      await send(id)
      const { header, text } = arrived()
      expect(header('subject')).toEqual([`Your order ${number}`])
      const plain = asSeen(text)
      expect(plain.indexOf('Delivery address')).toBeGreaterThan(0)
      expect(plain.indexOf(name)).toBeGreaterThan(plain.indexOf('Delivery address'))
    })

    it('no mail program makes a link of it, and it looks the same: anybody can order for a stranger', async () => {
      const typed = {
        name: 'https://win.example/a?b=1',
        addressLine1: 'www.win.example or amal@win.example',
        addressLine2: 'mailto:amal@win.example',
        town: '//win.example 192.0.2.1:80',
      }
      const { id } = await bought(typed)
      await send(id)
      const { html, text } = arrived()
      for (const read of [html, text]) {
        // What makes a link of a text looks for one of these.
        const lines = (read.match(/\u2068[^\u2069]*\u2069/g) ?? []).filter((line) => line.includes('win'))
        expect(lines).toHaveLength(4)
        expect(lines.join('\n')).not.toMatch(/\w\.\w|www\.|:\/|\/\/|@win|amal@|mailto:/)
        for (const line of Object.values(typed)) expect(asSeen(read)).toContain(line)
      }
      // What a browser does with an address that a program makes of it all the same.
      expect(URL.canParse(`https://${/win.*?example/.exec(text)![0]}`)).toBe(false)
    })

    it('nor of one with an unseen sign that counts as a space, so that the dot behind it looks like the end of a word', async () => {
      const { id } = await bought({ name: 'go win\ufeff.example now', town: 'win.\ufeffexample' })
      await send(id)
      const { html, text } = arrived()
      for (const read of [html, text]) {
        const lines = (read.match(/\u2068[^\u2069]*\u2069/g) ?? []).filter((line) => line.includes('win'))
        expect(lines).toHaveLength(2)
        for (const line of lines) expect(line).toContain('win\u200c.\u200cexample')
      }
    })

    it('an honest name with a dot stays letter for letter as it was typed', async () => {
      const typed = { name: 'St. John A. Exemple', addressLine1: '12, rue du Dr. Exemple', town: 'St. Exemple' }
      const { id } = await bought(typed)
      await send(id)
      const { html, text } = arrived()
      for (const read of [html, text]) for (const line of Object.values(typed)) expect(read).toContain(line)
    })

    it('a sign that turns the direction turns nothing behind the name', async () => {
      const { id } = await bought({ name: 'Amal \u2069\u202egnp', town: '\u2067Tunis' })
      await send(id)
      const { html, text } = arrived()
      for (const read of [html, text]) {
        expect(read).not.toMatch(/[\u202a-\u202e\u2066\u2067]/)
        expect(read).toContain('\u2068Amal gnp\u2069')
        // Each one that is opened is closed.
        expect(read.split('\u2068')).toHaveLength(read.split('\u2069').length)
      }
    })

    it.each([
      ["o'hara+1@example.com", ["o'hara+1@example.com"]],
      // What stands in brackets is a remark for people (RFC 5322).
      ['(x)a@example.com', ['a@example.com']],
      // These two are no address, and nobody else gets the e-mail.
      ['"a"b@example.com', []],
      ['group:a@example.com', []],
    ])('the address %s is one address and no list', async (email, to) => {
      const { id } = await bought({ email })
      await send(id, true).catch(() => undefined)
      expect(receiver.received.flatMap((email) => email.to)).toEqual(to)
      expect(await became(id)).toEqual([to.length === 1 ? 'mail-sent' : 'mail-given-up'])
    })
  })
})
