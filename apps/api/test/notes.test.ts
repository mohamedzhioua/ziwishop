import { randomUUID } from 'node:crypto'
import type { LoggerService } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { TestClock } from 'pg-boss'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { jobsOf } from '../src/jobs.js'
import { JOBS } from '../src/known-jobs.js'
import type { Language } from '../src/languages.js'
import type { NoteLook, OrderNote, OrderNotes } from '../src/modules/order/note-answers.js'
import { NotesRepository } from '../src/modules/order/notes.repository.js'
import { PaymentService } from '../src/modules/payment/payment.service.js'
import { WorkList } from '../src/work-list.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { mailReceiver, opened, type MailReceiver } from './support/mail-receiver.js'
import { savesDuring } from './support/meeting.js'
import { buy, BUYER, press, purchaseOf } from './support/purchase.js'
import { idOfOrder, kept, staff } from './support/staff.js'

const MAIL_FROM = 'ZIWI <orders@shop.example>'
/** A worker asks for jobs every two seconds. On a busy computer all takes longer. */
const SOON = { timeout: 15_000, interval: 100 }
/** For a test that waits so for more than one thing. */
const LONG = { timeout: 60_000 }
/** Nobody listens there. */
const NOBODY = 'smtp://127.0.0.1:1'
/** A sentence that stands nowhere else, so that it is found wherever it gets to. */
const SECRET = 'Rang twice, sounded unsure about the coat'
const WORDS = 'Bonjour Amal,\n\nVotre colis part demain.'

describe('the notes of an order', { tags: ['database'] }, () => {
  const { url, ownUrl, pool } = useDatabase()
  let receiver: MailReceiver
  let app: NestFastifyApplication
  let ends: (() => Promise<unknown>)[]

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
  async function bought(language: Language = 'fr') {
    const made = await buy(app, [['COAT-NAVY-M', 1]], { language })
    return { ...made, id: await idOfOrder(pool, made.order.number) }
  }
  /** What staff do with the notes of one order. */
  const notesOf = (orderId: string) => {
    const post = (path: string, payload: object) =>
      app.inject({ method: 'POST', url: `/api/admin/ziwi/orders/${orderId}/notes${path}`, payload })
    const right = async <Answer>(answer: ReturnType<typeof post>) => {
      const { statusCode, body } = await answer
      if (statusCode !== 200) throw new Error(`staff got ${statusCode}: ${body}`)
      return JSON.parse(body) as Answer
    }
    return {
      post,
      ask: () => app.inject(`/api/admin/ziwi/orders/${orderId}/notes`),
      all: async () => (await app.inject(`/api/admin/ziwi/orders/${orderId}/notes`)).json<OrderNotes>().notes,
      write: (text: string, key: string = randomUUID()) => right<OrderNote>(post('', { key, text })),
      look: (text: string) => right<NoteLook>(post('/look', { text })),
      send: (text: string, seen: string, key: string = randomUUID()) => post('/send', { key, text, seen }),
      /** Looks at it, and then sends it. */
      sent: async (text: string) => {
        const { seen } = await right<NoteLook>(post('/look', { text }))
        return await right<OrderNote>(post('/send', { key: randomUUID(), text, seen }))
      },
    }
  }
  const jobs = async () => {
    const all = `SELECT state, data, output FROM pgboss.job WHERE name = 'send-note-email' ORDER BY created_on`
    return (await pool.query<{ state: string; data: object; output: object | null }>(all)).rows
  }
  /** The list of work begins, and only with what is about notes: the e-mail of each purchase would go out beside them. */
  async function workBegins(api = app, clock?: TestClock) {
    await pool.query(`DELETE FROM pgboss.job WHERE name = 'send-order-email'`)
    const list = new WorkList(clock ? ownUrl : url, JOBS, clock)
    ends.push(async () => {
      await list.beforeApplicationShutdown()
      await list.onApplicationShutdown()
    })
    await list.start(jobsOf(api))
  }
  /** Does the job of this note, as the list of work does. */
  const deliver = (noteId: string, isLastTry = false, api = app) =>
    jobsOf(api)['send-note-email']({ noteId, shop: inject('ziwi') }, isLastTry)
  /** What became of the e-mail of the newest note. */
  const became = async (orderId: string) => (await notesOf(orderId).all())[0]!.email?.state
  const fieldsOf = (answer: { json: <T>() => T }) => answer.json<{ fields: object[] }>().fields

  beforeAll(async () => {
    receiver = await mailReceiver()
    app = await startApp({ DATABASE_URL: url, MAIL_URL: receiver.url, MAIL_FROM })
    await fillIn(app, plainProduct('Coat'), 500)
  })
  beforeEach(async () => {
    ends = []
    receiver.received.length = 0
    receiver.commands.length = 0
    receiver.answers = () => undefined
    await pool.query(`DELETE FROM pgboss.job WHERE name LIKE 'send-%'`)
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

  describe('for staff alone', () => {
    it('are kept with their moment, the newest first, and no cache keeps the answer', async () => {
      const from = Date.now()
      const { id } = await bought()
      const first = await notesOf(id).write('  Rang once.\r\nNobody there.  ')
      const second = await notesOf(id).write(SECRET)
      const answer = await notesOf(id).ask()
      expect(answer.headers['cache-control']).toBe('no-store')
      expect(answer.json()).toEqual({ notes: [second, first] })
      expect(first).toEqual({
        id: expect.any(String) as string,
        writtenAt: expect.any(String) as string,
        text: 'Rang once.\nNobody there.',
        email: null,
      })
      expect(new Date(first.writtenAt).getTime()).toBeGreaterThanOrEqual(from)
      // Another order has none of them.
      expect(await notesOf((await bought()).id).all()).toEqual([])
    })

    it('reach the customer in no e-mail, no answer of the shop and no log', async () => {
      const log = logOf(app)
      const { id, order, buyer, opened: checkout } = await bought()
      const { id: noteId } = await notesOf(id).write(SECRET)
      // Also when somebody makes a job for it, there is no e-mail that it could send.
      await deliver(noteId, true)
      expect(await jobs()).toEqual([])
      await app.get(PaymentService, { strict: false }).sendEmail(id, false)
      expect(receiver.received).toHaveLength(1)
      const { html, text } = opened(receiver.received[0]!)

      const cookie = { cookie: buyer.cookie }
      const answers = [
        await app.inject({
          method: 'POST',
          url: '/api/shop/ziwi/orders/follow',
          headers: cookie,
          payload: { number: order.number, email: BUYER.email },
        }),
        await app.inject({ url: '/api/shop/ziwi/orders/last?country=tn', headers: cookie }),
        await press(app, buyer, purchaseOf(checkout)),
        await app.inject({ url: '/api/shop/ziwi/bag?country=tn&language=en', headers: cookie }),
      ]
      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200, 200, 200])
      for (const read of [html, text, log(), ...answers.map(({ body }) => body)]) expect(read).not.toContain('sounded')
      expect(await kept(pool, id)).toMatchObject({ history: ['ordered', 'mail-sent'] })
      // The page of the order itself and the list say nothing of it either: only this route does.
      expect((await staff(app).ask(`/${id}`)).body).not.toContain('sounded')
    })

    it('are written about an order without an address, and about a cancelled one', async () => {
      const { id } = await bought()
      await staff(app).does('cancel', id)
      await pool.query('DELETE FROM order_address WHERE order_id = $1', [id])
      await notesOf(id).write(SECRET)
      expect(await notesOf(id).all()).toMatchObject([{ text: SECRET, email: null }])
    })
  })

  describe('for the customer', () => {
    it('are looked at first, in the language of the purchase, and nothing is written or sent by that', async () => {
      const { id, order } = await bought('ar')
      const answer = await notesOf(id).post('/look', { text: WORDS })
      expect(answer.headers['cache-control']).toBe('no-store')
      const look = answer.json<NoteLook>()
      expect(look).toMatchObject({ to: BUYER.email, language: 'ar', subject: `بخصوص طلبك رقم ${order.number}` })
      expect(look.html).toContain('<html lang="ar" dir="rtl">')
      expect(look.html).toContain('Votre colis part demain.')
      expect([await notesOf(id).all(), await jobs(), receiver.commands]).toEqual([[], [], []])
    })

    it('arrive as they were looked at, also when the order reads otherwise by then', { timeout: 60_000 }, async () => {
      const { id } = await bought()
      const { seen, ...look } = await notesOf(id).look(WORDS)
      const written = (await notesOf(id).send(WORDS, seen)).json<OrderNote>()
      expect(written).toMatchObject({ text: WORDS, email: { state: 'waiting', moment: null } })
      // The press only leaves a job behind, with an id and nothing else.
      expect(receiver.commands).toEqual([])
      expect(await jobs()).toEqual([
        { state: 'created', data: { noteId: written.id, shop: inject('ziwi') }, output: null },
      ])
      // As if a new version of the shop wrote its e-mails in other words.
      await pool.query(`UPDATE "order" SET language = 'en', number = 'AAAA-AAAA' WHERE id = $1`, [id])

      await workBegins()
      await expect.poll(() => became(id), SOON).toBe('sent')
      expect(receiver.received.map(({ to }) => to)).toEqual([[BUYER.email]])
      const { header, html, text } = opened(receiver.received[0]!)
      expect({ to: header('to')[0], subject: header('subject')[0], html, text }).toEqual({
        to: look.to,
        subject: look.subject,
        html: look.html.trim(),
        text: look.text.trim(),
      })
      expect(header('message-id')).toEqual([`<note.${written.id}@shop.example>`])
      expect((await notesOf(id).all())[0]!.email!.moment).toEqual(expect.any(String))
    })

    it('leave the e-mail of the purchase alone: it goes out after them, and the history speaks of that one only', async () => {
      const { id } = await bought()
      await deliver((await notesOf(id).sent(WORDS)).id)
      expect((await kept(pool, id)).history).toEqual(['ordered'])
      await app.get(PaymentService, { strict: false }).sendEmail(id, false)
      expect((await kept(pool, id)).history).toEqual(['ordered', 'mail-sent'])
      expect(receiver.received).toHaveLength(2)
      // And one that is given up is no word about the purchase either.
      await deliver((await notesOf(id).sent('Encore')).id, true, await another(''))
      expect([await became(id), (await kept(pool, id)).history]).toEqual(['given-up', ['ordered', 'mail-sent']])
    })

    it('go to the customer of a cancelled order: that is how they hear of it', async () => {
      const { id } = await bought()
      await staff(app).does('cancel', id)
      await deliver((await notesOf(id).sent('Nous avons annulé votre commande.')).id)
      expect(await became(id)).toBe('sent')
      expect(receiver.received).toHaveLength(1)
    })

    it('do not go out when the order was cancelled after the press: they may be wrong, and Home says so', async () => {
      const { id } = await bought()
      const note = await notesOf(id).sent(WORDS)
      await staff(app).does('cancel', id)
      await deliver(note.id)
      expect([await became(id), receiver.commands]).toEqual(['given-up', []])
      expect((await staff(app).list('?mail=given-up')).orders.map((order) => order.id)).toContain(id)
    })

    it('cannot be looked at or sent without an address, and nothing is written', async () => {
      const { id } = await bought()
      const { seen } = await notesOf(id).look(WORDS)
      await pool.query('DELETE FROM order_address WHERE order_id = $1', [id])
      for (const answer of [await notesOf(id).post('/look', { text: WORDS }), await notesOf(id).send(WORDS, seen)]) {
        expect(answer.json()).toMatchObject({ type: '/problems/no-address', status: 409 })
      }
      expect([await notesOf(id).all(), await jobs()]).toEqual([[], []])
    })

    it('are given up when the address was erased before the e-mail went out', async () => {
      const { id } = await bought()
      const note = await notesOf(id).sent(WORDS)
      await pool.query('DELETE FROM order_address WHERE order_id = $1', [id])
      await deliver(note.id)
      expect([await became(id), receiver.commands]).toEqual(['given-up', []])
    })

    it('are refused when what is sent is not what was looked at', async () => {
      const { id } = await bought()
      const { seen } = await notesOf(id).look(WORDS)
      const answers = [
        await notesOf(id).send(`${WORDS} Peut-être.`, seen),
        await notesOf(id).send(WORDS, 'x'),
        await notesOf((await bought()).id).send(WORDS, seen),
      ]
      // Nobody can change an address today. Whoever builds that finds here that the look named the old one.
      await pool.query(`UPDATE order_address SET email = 'sami@example.com' WHERE order_id = $1`, [id])
      answers.push(await notesOf(id).send(WORDS, seen))
      for (const answer of answers) expect(fieldsOf(answer)).toEqual([{ field: '/seen', code: 'changed' }])
      expect([await notesOf(id).all(), await jobs()]).toEqual([[], []])
    })
  })

  describe('at the same moment', () => {
    const holds = (id: string) => `SELECT 1 FROM "order" WHERE id = '${id}' FOR UPDATE`

    it('two presses make one note and one e-mail, and a third one later gets the same answer', async () => {
      const { id } = await bought()
      const { seen } = await notesOf(id).look(WORDS)
      const key = randomUUID()
      const again = () => notesOf(id).send(WORDS, seen, key)
      const answers = await savesDuring(pool, holds(id), [again, again], 'ROLLBACK')
      const [first, second] = answers.map((answer) => answer.json<OrderNote>())
      expect(first).toMatchObject({ text: WORDS, email: { state: 'waiting' } })
      expect(second).toEqual(first)
      expect((await again()).json()).toEqual(first)
      expect(await notesOf(id).all()).toHaveLength(1)
      expect(await jobs()).toHaveLength(1)

      const own = randomUUID()
      const write = () => notesOf(id).post('', { key: own.toUpperCase(), text: SECRET })
      const notes = await savesDuring(pool, holds(id), [write, write], 'ROLLBACK')
      expect(notes[1]!.json()).toEqual(notes[0]!.json())
      expect(await notesOf(id).all()).toHaveLength(2)
    })

    it('the key of one note is not good for another: other words, another order, or staff alone instead of the customer', async () => {
      const { id } = await bought()
      const key = randomUUID()
      const note = await notesOf(id).write(WORDS, key)
      const { seen } = await notesOf(id).look(WORDS)
      const answers = [
        await notesOf(id).post('', { key, text: SECRET }),
        await notesOf((await bought()).id).post('', { key, text: WORDS }),
        await notesOf(id).send(WORDS, seen, key),
      ]
      for (const answer of answers) expect(fieldsOf(answer)).toEqual([{ field: '/key', code: 'taken' }])
      expect(await notesOf(id).all()).toEqual([note])
      expect(await jobs()).toEqual([])
    })

    it('two staff who both looked: the second one hears that something has changed, and the customer gets one e-mail', async () => {
      const { id } = await bought()
      const looks = [await notesOf(id).look(WORDS), await notesOf(id).look('Votre colis part jeudi.')]
      const answers = await savesDuring(
        pool,
        holds(id),
        [
          () => notesOf(id).send(WORDS, looks[0]!.seen),
          () => notesOf(id).send('Votre colis part jeudi.', looks[1]!.seen),
        ],
        'ROLLBACK',
      )
      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 409])
      expect(fieldsOf(answers[1]!)).toEqual([{ field: '/seen', code: 'changed' }])
      expect(await notesOf(id).all()).toMatchObject([{ text: WORDS }])
      expect(await jobs()).toHaveLength(1)
      // Who looks again can send it all the same.
      await notesOf(id).sent('Votre colis part jeudi.')
      expect(await notesOf(id).all()).toHaveLength(2)
    })

    it('an order that is cancelled meanwhile is looked at again: what was written may be wrong by now', async () => {
      const { id } = await bought()
      const { seen } = await notesOf(id).look(WORDS)
      const acts = [() => staff(app).send('cancel', [id]), () => notesOf(id).send(WORDS, seen)]
      const [, answer] = await savesDuring(pool, holds(id), acts, 'ROLLBACK')
      expect(fieldsOf(answer!)).toEqual([{ field: '/seen', code: 'changed' }])
      expect(await jobs()).toEqual([])
    })

    it('two notes for staff alone are both kept', async () => {
      const { id } = await bought()
      const acts = ['one', 'two'].map((text) => () => notesOf(id).post('', { key: randomUUID(), text }))
      const answers = await savesDuring(pool, holds(id), acts, 'ROLLBACK')
      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect((await notesOf(id).all()).map(({ text }) => text)).toEqual(['two', 'one'])
    })
  })

  describe('their e-mail', () => {
    it('is tried as long as that of an order', () => {
      expect(JOBS['send-note-email']).toEqual(JOBS['send-order-email'])
    })

    it('is tried again while the mail server is away, and given up at the last try. Whoever comes later leaves it so', async () => {
      const { id } = await bought()
      const note = await notesOf(id).sent(WORDS)
      const away = await another(NOBODY)
      await expect(deliver(note.id, false, away)).rejects.toThrow('ESOCKET')
      expect(await became(id)).toBe('waiting')
      await expect(deliver(note.id, true, away)).rejects.toThrow('ESOCKET')
      expect(await became(id)).toBe('given-up')
      await deliver(note.id)
      expect([await became(id), receiver.received]).toEqual(['given-up', []])
    })

    it(
      'waits for no program that was torn away in the last try: the list tries once more, and says how it ended',
      LONG,
      async () => {
        const { id } = await bought()
        await notesOf(id).sent(WORDS)
        // What such a program leaves: a try that began a day after the press, and that nobody ended.
        await pool.query(
          `UPDATE pgboss.job SET state = 'active', retry_count = 144, created_on = now() - interval '25 hours',
           started_on = now() - interval '1 hour' WHERE name = 'send-note-email'`,
        )
        const clock = new TestClock()
        await workBegins(await another(NOBODY), clock)
        await clock.tick(65_000)
        await expect.poll(async () => (await jobs())[0]?.state, SOON).toBe('retry')
        expect(await became(id)).toBe('waiting')
        // Ten minutes later. The clock would ask the database at each of its looks until then.
        await pool.query(`UPDATE pgboss.job SET start_after = now() WHERE name = 'send-note-email'`)
        await clock.tick(5_000)
        await expect.poll(() => became(id), SOON).toBe('given-up')
      },
    )

    it('is given up at once when the address is wrong, and neither log, job nor error holds a word or an address', async () => {
      const { id } = await bought()
      const { id: noteId } = await notesOf(id).sent(SECRET)
      receiver.answers = (command) =>
        command.startsWith('RCPT') ? `550 5.1.1 <${BUYER.email}> does not live here: ${SECRET}` : undefined
      const log = logOf(app)
      await workBegins()
      await expect.poll(async () => (await jobs())[0]?.output, SOON).toEqual({ code: 'EENVELOPE_550' })
      expect(await became(id)).toBe('given-up')
      expect(log()).toContain('The job send-note-email failed: EENVELOPE_550')
      const error = await deliver((await notesOf(id).sent(SECRET)).id).then(String, (error: Error) => error.stack!)
      expect(error).toContain('EENVELOPE_550')
      for (const read of [log(), error, JSON.stringify(await jobs())]) {
        expect(read).not.toMatch(/sounded|example\.com|Exemple/)
      }
      expect(noteId).toBeDefined()
    })

    it('is sent once when two APIs do its job at the same moment', async () => {
      const { id } = await bought()
      const note = await notesOf(id).sent(WORDS)
      const other = await another(receiver.url)
      let second: Promise<void> | undefined
      receiver.answers = (command) => {
        if (command.startsWith('RCPT')) second ??= deliver(note.id, false, other)
        return undefined
      }
      const notes = app.get(NotesRepository, { strict: false })
      const write = notes.became.bind(notes)
      const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
      let haveMet = false
      // It writes down that it is out only when the other one waits for it, or has sent a second one.
      vi.spyOn(notes, 'became').mockImplementationOnce(async (...what) => {
        const others = async () => (await pool.query(waiting)).rows.length + receiver.received.length - 1
        await expect.poll(others, SOON).toBe(1)
        haveMet = true
        await write(...what)
      })
      await deliver(note.id)
      await second
      expect([haveMet, receiver.received.length, await became(id)]).toEqual([true, 1, 'sent'])
    })

    it('is not sent again when the database cannot write at first that it went out', async () => {
      const { id } = await bought()
      const note = await notesOf(id).sent(WORDS)
      vi.spyOn(NotesRepository.prototype, 'became').mockRejectedValueOnce(new Error('the database is away'))
      await deliver(note.id)
      expect([receiver.received.length, await became(id)]).toEqual([1, 'sent'])
    })

    it('keeps no staff waiting while the mail server is slow', async () => {
      const { id } = await bought()
      const note = await notesOf(id).sent(WORDS)
      receiver.answers = (command) => (command.startsWith('RCPT') ? null : undefined)
      const sending = deliver(note.id).catch((error: Error) => error.message)
      await expect.poll(() => receiver.commands.at(-1), SOON).toContain('RCPT')
      await notesOf(id).write(SECRET)
      expect((await staff(app).does('confirm', id)).refused).toEqual([])
      await receiver.goAway()
      await receiver.comeBack()
      expect(await sending).toMatch(/^E[A-Z]+$/)
    })
  })

  it('are refused a wrong body, at each value, and are not there for an order that nobody has', async () => {
    const { id } = await bought()
    const { post } = notesOf(id)
    expect(fieldsOf(await post('', {}))).toEqual([
      { field: '/key', code: 'missing' },
      { field: '/text', code: 'missing' },
    ])
    const key = randomUUID()
    const cases: [string, string][] = [
      ['  \n ', 'missing'],
      ['x'.repeat(2001), 'too-long'],
      ['a\0b', 'not-valid'],
      ['a\u0007b', 'not-valid'],
      ['a\ud800b', 'not-valid'],
    ]
    for (const [text, code] of cases) {
      for (const [path, body] of [
        ['', { key, text }],
        ['/look', { text }],
        ['/send', { key, text, seen: 'x' }],
      ] as const) {
        expect(fieldsOf(await post(path, body)), `${path} ${code}`).toEqual([{ field: '/text', code }])
      }
    }
    expect((await post('', { key, text: 'x'.repeat(2000) })).statusCode).toBe(200)

    const nobody = notesOf(randomUUID())
    const answers = [
      await nobody.ask(),
      await nobody.post('', { key: randomUUID(), text: 'a' }),
      await nobody.post('/look', { text: 'a' }),
      await nobody.send('a', 'x'),
    ]
    expect(answers.map(({ statusCode }) => statusCode)).toEqual([404, 404, 404, 404])
    expect(fieldsOf(await notesOf('K7MP-3XQ9').ask())).toEqual([{ field: 'id', code: 'not-valid' }])
  })

  it('when the database refuses a note, nothing of it stays and no log holds its words', async () => {
    const { id } = await bought()
    const { seen } = await notesOf(id).look(SECRET)
    const log = logOf(app)
    await pool.query('ALTER TABLE order_note_email ADD CONSTRAINT never CHECK (false) NOT VALID')
    let status: number
    try {
      status = (await notesOf(id).send(SECRET, seen)).statusCode
    } finally {
      await pool.query('ALTER TABLE order_note_email DROP CONSTRAINT never')
    }
    expect(status).toBe(500)
    expect(log()).toContain('never')
    expect(log()).not.toMatch(/sounded|example\.com|Exemple/)
    expect([await notesOf(id).all(), await jobs()]).toEqual([[], []])
  })
})
