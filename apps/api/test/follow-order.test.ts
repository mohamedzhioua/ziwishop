import { setTimeout as sleep } from 'node:timers/promises'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { ConsoleLogger } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { FollowOrderService } from '../src/modules/order/follow-order.service.js'
import type { FollowedOrder } from '../src/modules/order/followed-order.js'
import { OrderRepository } from '../src/modules/order/order.repository.js'
import { WrongTries } from '../src/modules/order/wrong-tries.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { buy, BUYER, giveRule } from './support/purchase.js'
import { questionsOf } from './support/questions.js'
import { idOfOrder, staff } from './support/staff.js'

const MINUTE = 60_000
const tnd = (amount: number) => ({ amount, currency: 'TND' })
const { email } = BUYER
const NOBODY = 'nobody@example.com'
/** Well formed, and no order has it: a number has no 0. */
const NO_NUMBER = '0000-0000'
/** As a phone that is set to Arabic writes them. */
const inArabicDigits = (text: string) => text.replace(/\d/g, (digit) => String.fromCharCode(0x660 + Number(digit)))

describe('whoever follows an order', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = (number: unknown, email: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url: '/api/shop/ziwi/orders/follow', headers, payload: { number, email } })
  const statusOf = async (...asked: Parameters<typeof ask>) => (await ask(...asked)).statusCode
  const newOrder = async () => await buy(app, [['COAT-S', 1]], { language: 'fr' })
  /** Five wrong tries for this number, so the next one waits. */
  const useUp = async (number: string) => {
    const all = await Promise.all(Array.from({ length: 5 }, () => statusOf(number, NOBODY)))
    expect(all).toEqual([404, 404, 404, 404, 404])
  }
  /** Only the clock of the code moves: no timer and nothing of the database hangs on it. */
  const at = (moment: number) => vi.useFakeTimers({ toFake: ['Date'], now: moment })

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = [
      { size: 'S', code: 'COAT-S', prices: inEachCurrency(100) },
      { size: 'M', code: 'COAT-M', prices: inEachCurrency(101) },
    ]
    const texts = { en: { name: 'Coat' }, fr: { name: 'Manteau' } }
    const colours = [{ texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } }, variants }]
    await fillIn(app, plainProduct('Coat', { texts, colours }), 500)
    await giveRule(pool, 'tn', { delivery: 7000, freeFrom: null, returnDays: 14, returnFee: 5000 })
  }, 60_000)
  afterEach(() => {
    vi.useRealTimers()
  })
  afterAll(() => app.close())

  describe('with its number and the e-mail address of the purchase', () => {
    it('reads what was bought in the words of the purchase, every cost, the rule for a return, and of the address the town alone', async () => {
      const pieces: [string, number][] = [
        ['COAT-M', 2],
        ['COAT-S', 1],
      ]
      const { order, opened } = await buy(app, pieces, { language: 'fr' })
      const answer = await ask(order.number, email)
      expect(answer.statusCode, answer.body).toBe(200)
      expect(answer.headers['cache-control']).toBe('no-store')
      expect(answer.json()).toEqual({
        number: order.number,
        orderedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/) as string,
        country: 'tn',
        language: 'fr',
        state: 'to-confirm',
        paymentState: 'waiting',
        lines: [
          { name: 'Manteau', colour: 'Marine', size: 'M', pieces: 2, price: tnd(3030) },
          { name: 'Manteau', colour: 'Marine', size: 'S', pieces: 1, price: tnd(3000) },
        ],
        costs: { pieces: tnd(9060), delivery: tnd(7000), total: tnd(16060) },
        returnRule: { days: 14, fee: tnd(5000) },
        town: BUYER.town,
      })
      const id = await idOfOrder(pool, order.number)
      const others = Object.values(BUYER).filter((typed) => typed !== BUYER.town)
      for (const secret of [...others, opened.key, id]) expect(answer.body).not.toContain(secret)
    })

    it('finds it however both are typed: capitals, spaces, another line, signs that nobody sees', async () => {
      const { number } = (await newOrder()).order
      const signs = number.replace('-', '').toLowerCase()
      for (const typed of [
        signs,
        ` ${signs.slice(0, 4)} ${signs.slice(4)} `,
        number.replace('-', '–'),
        `\u2066${number}\u2069`,
        inArabicDigits(number),
      ]) {
        expect(await statusOf(typed, email), typed).toBe(200)
      }
      for (const typed of [email.toUpperCase(), ` ${email} `, `\u202a${email}\u202c`]) {
        expect(await statusOf(number, typed), typed).toBe(200)
      }
    })

    it('reads how it stands: confirmed, paid, and cancelled without the reason of staff', async () => {
      const { number } = (await newOrder()).order
      const id = await idOfOrder(pool, number)
      const now = async () => (await ask(number, email)).json<FollowedOrder>()
      await staff(app).does('confirm', id)
      expect(await now()).toMatchObject({ state: 'to-send', paymentState: 'waiting' })
      await staff(app).does('money-received', id)
      expect(await now()).toMatchObject({ state: 'to-send', paymentState: 'paid' })
      await staff(app).does('money-taken-back', id)
      await staff(app).does('cancel', id)
      const answer = await ask(number, email)
      expect(answer.json()).toMatchObject({ number, state: 'cancelled', paymentState: 'waiting' })
      expect(answer.body).not.toMatch(/buyer-asked|reason|history|mail/i)
    })

    it('reads it as it was bought, whatever changed since. One without a rule says nothing about a return', async () => {
      const { number } = (await newOrder()).order
      const before = (await ask(number, email)).json<FollowedOrder>()
      await pool.query(`UPDATE product_text SET name = name || ' 2'`)
      await giveRule(pool, 'tn', { delivery: 9000, returnDays: 60 })
      expect((await ask(number, email)).json()).toEqual(before)
      await pool.query('UPDATE "order" SET return_days = 0, return_fee = 0 WHERE number = $1', [number])
      expect((await ask(number, email)).json()).toEqual({ ...before, returnRule: null })
    })
  })

  describe('with a wrong pair', () => {
    it('gets the same answer, byte for byte, whether the number or the address is wrong. It repeats neither', async () => {
      const { number } = (await newOrder()).order
      const erased = (await newOrder()).order.number
      await pool.query('DELETE FROM order_address WHERE order_id = $1', [await idOfOrder(pool, erased)])
      const answers = [
        await ask(number, NOBODY),
        await ask(NO_NUMBER, email),
        await ask(NO_NUMBER, NOBODY),
        await ask('no number', email),
        // Nobody can prove any more that this one is theirs.
        await ask(erased, email),
      ].map(({ statusCode, rawPayload, headers }) => ({
        statusCode,
        // The clock goes on between them.
        headers: { ...headers, date: null },
        body: rawPayload.toString('latin1'),
      }))
      expect(answers[0]).toMatchObject({ statusCode: 404, headers: { 'cache-control': 'no-store' } })
      for (const answer of answers) expect(answer).toEqual(answers[0])
      expect(answers[0]!.body).not.toMatch(new RegExp(`${number}|${NO_NUMBER}|example`, 'i'))
    })

    describe('takes the same time, whether an order has the number or not', () => {
      /** The shortest of three: a busy computer makes some of them longer, and none shorter. */
      const shortest = async (status: number, number: string) => {
        const took: number[] = []
        for (let time = 0; time < 3; time += 1) {
          const from = performance.now()
          expect(await statusOf(number, NOBODY)).toBe(status)
          took.push(performance.now() - from)
        }
        return Math.min(...took)
      }

      it.each([
        { what: 'a wrong pair', none: 'DDDD-0001', status: 404, reads: { there: 150, none: 0 }, least: 300 },
        { what: 'the sixth try', none: 'DDDD-0002', status: 429, reads: { there: 150, none: 0 }, least: 300 },
        // Then it is the next full 300 milliseconds.
        { what: 'a slow database', none: 'DDDD-0003', status: 404, reads: { there: 480, none: 320 }, least: 600 },
      ])('$what', async ({ none, status, reads, least }) => {
        const { number } = (await newOrder()).order
        if (status === 429) for (const one of [number, none]) await useUp(one)
        const orders = app.get(OrderRepository, { strict: false })
        const read = orders.followed.bind(orders)
        const slow = vi.spyOn(orders, 'followed').mockImplementation(async (number) => {
          const found = await read(number)
          await sleep(found === null ? reads.none : reads.there)
          return found
        })
        try {
          const took = [await shortest(status, number), await shortest(status, none)]
          // A timer may ring a little early.
          expect(Math.min(...took)).toBeGreaterThan(least - 10)
          expect(Math.abs(took[0]! - took[1]!)).toBeLessThan(100)
        } finally {
          slow.mockRestore()
        }
      })
    })

    it('asks the database as much, whether an order has the number or not', async () => {
      const { number } = (await newOrder()).order
      const asked = (number: string) => questionsOf(() => ask(number, NOBODY))
      // The first one may also open a connection.
      await asked(number)
      expect(await asked(number)).toBe(await asked('DDDD-0004'))
    })

    it.each([
      { what: 'an order', isThere: true },
      { what: 'no order', isThere: false },
    ])('waits from the sixth try on, for a number of $what: also with the right address', async ({ isThere }) => {
      const number = isThere ? (await newOrder()).order.number : 'CCCC-CCCC'
      const before = Date.now()
      await useUp(number)
      const answer = await ask(number, email)
      expect(answer.json()).toEqual({
        type: '/problems/too-many-tries',
        title: 'Too Many Requests',
        status: 429,
        detail: 'Too many wrong tries for this number.',
        until: expect.any(String) as string,
      })
      expect(answer.headers['cache-control']).toBe('no-store')
      const until = Date.parse(answer.json<{ until: string }>().until)
      expect(until).toBeGreaterThanOrEqual(before + 15 * MINUTE)
      expect(until).toBeLessThanOrEqual(Date.now() + 15 * MINUTE)
      // Another number is not in its way.
      expect(await statusOf((await newOrder()).order.number, email)).toBe(200)
    })

    it('shares one count between all ways to type a number', async () => {
      const { number } = (await newOrder()).order
      const signs = number.replace('-', '')
      const ways = [
        number,
        signs,
        signs.toLowerCase(),
        `${signs.slice(0, 2)} ${signs.slice(2)}`,
        `\u2066${number}\u2069`,
      ]
      for (const typed of ways) expect(await statusOf(typed, NOBODY), typed).toBe(404)
      expect(await statusOf(number.toLowerCase(), NOBODY)).toBe(429)
    })

    it('cannot get more tries by sending them at the same moment', async () => {
      const { number } = (await newOrder()).order
      const all = await Promise.all(Array.from({ length: 12 }, () => statusOf(number, NOBODY)))
      expect(all.toSorted()).toEqual([...Array<number>(5).fill(404), ...Array<number>(7).fill(429)])
    })

    it('has to wait until 15 minutes after the oldest of the five, and tries meanwhile make it no longer', async () => {
      const { number } = (await newOrder()).order
      const start = Date.now()
      // One each minute.
      for (const minute of [0, 1, 2, 3, 4]) {
        at(start + minute * MINUTE)
        expect(await statusOf(number, NOBODY)).toBe(404)
      }
      for (const minute of [5, 9, 14.9]) {
        at(start + minute * MINUTE)
        expect((await ask(number, NOBODY)).json()).toMatchObject({
          status: 429,
          until: new Date(start + 15 * MINUTE).toISOString(),
        })
      }
      at(start + 15 * MINUTE)
      expect(await statusOf(number, email)).toBe(200)
      // The right one took no place. A wrong one does: the next is free a minute later.
      expect(await statusOf(number, NOBODY)).toBe(404)
      expect((await ask(number, NOBODY)).json()).toMatchObject({ until: new Date(start + 16 * MINUTE).toISOString() })
    })

    it('never keeps the browser out in which it was bought. Any other one waits, whatever cookie it has', async () => {
      const { order, buyer } = await newOrder()
      const other = await newOrder()
      await useUp(order.number)
      const { cookie } = buyer
      expect(await statusOf(order.number, email, { cookie })).toBe(200)
      // Its cookie alone is not enough: both have to be right.
      const waiting = [
        await ask(order.number, NOBODY, { cookie }),
        await ask(order.number, email, { cookie: other.buyer.cookie }),
        await ask(order.number, email),
      ].map(({ body }) => body)
      expect(waiting[0]).toContain('/problems/too-many-tries')
      expect(new Set(waiting).size).toBe(1)
      // The job of the night has emptied the fingerprint: then it is a browser like any other.
      await pool.query('UPDATE "order" SET fingerprint = NULL WHERE number = $1', [order.number])
      expect(await statusOf(order.number, email, { cookie })).toBe(429)
    })
  })

  it('has no limit on right tries, and a fault of ours is no wrong one', async () => {
    const { number } = (await newOrder()).order
    for (let time = 0; time < 7; time += 1) expect(await statusOf(number, email)).toBe(200)
    const broken = vi.spyOn(app.get(OrderRepository, { strict: false }), 'followed')
    for (let time = 0; time < 7; time += 1) {
      broken.mockRejectedValueOnce(new Error('away'))
      expect(await statusOf(number, NOBODY)).toBe(500)
    }
    broken.mockRestore()
    expect(await statusOf(number, NOBODY)).toBe(404)
  })

  it('leaves at most 10,000 numbers in memory after 20,000 invented ones, the newest', async () => {
    const [service, tries] = [app.get(FollowOrderService, { strict: false }), app.get(WrongTries, { strict: false })]
    // What this is about is the memory. The database has none of them either.
    const none = vi.spyOn(app.get(OrderRepository, { strict: false }), 'followed').mockResolvedValue(null)
    const invented = Array.from({ length: 20_000 }, (_, at) => `I${at}`)
    const now = new Date()
    const follow = (number: string) => service.follow({ number, email }, null, now)
    try {
      for (let time = 0; time < 5; time += 1) await follow(invented[0]!)
      const answers = await Promise.all(invented.slice(1).map(follow))
      expect(answers.every((answer) => answer === null)).toBe(true)
      expect(tries.size).toBe(10_000)
      // The first one was forgotten, and the last one is still counted.
      expect(await follow(invented[0]!)).toBeNull()
      for (let time = 0; time < 4; time += 1) await follow(invented.at(-1)!)
      await expect(follow(invented.at(-1)!)).rejects.toMatchObject({ status: 429 })
      expect(tries.size).toBe(10_000)
    } finally {
      none.mockRestore()
    }
  })

  it('keeps nothing of what somebody typed around a number, however long it is', async () => {
    setFlagsFromString('--expose-gc')
    const collect = runInNewContext('gc') as () => void
    /** In millions of bytes. What the last requests leave goes only after a few turns. */
    const held = async () => {
      for (let turn = 0; turn < 5; turn += 1) {
        await sleep(20)
        collect()
      }
      return process.memoryUsage().heapUsed / 1_000_000
    }
    const around = ' '.repeat(500_000)
    const send = (from: number) =>
      Promise.all(
        Array.from({ length: 20 }, (_, at) => statusOf(`${around}${'X'.repeat(26)}${from + at}`, `${around}${NOBODY}`)),
      )
    // Its driver reads a number in a way that lets go of the rest. The count must not live by that.
    const none = vi.spyOn(app.get(OrderRepository, { strict: false }), 'followed').mockResolvedValue(null)
    try {
      await send(1000)
      const before = await held()
      // 80 million letters come in.
      for (const from of [2000, 3000, 4000, 5000]) expect(new Set(await send(from))).toEqual(new Set([404]))
      expect((await held()) - before).toBeLessThan(15)
    } finally {
      none.mockRestore()
    }
  })

  describe('is refused', () => {
    it('a value that is missing or not well formed, at its field. It is no try, and is not repeated', async () => {
      const wrong = async (number: unknown, email: unknown) => {
        const answer = await ask(number, email)
        expect(answer.statusCode).toBe(400)
        expect(answer.headers['cache-control']).toBe('no-store')
        expect(answer.body).not.toMatch(/amal|K7MP/)
        return answer.json<{ fields: object[] }>().fields
      }
      expect(await wrong(undefined, undefined)).toEqual([
        { field: '/number', code: 'missing' },
        { field: '/email', code: 'missing' },
      ])
      expect(await wrong('K7MP'.repeat(26), 'amal.example.com')).toEqual([
        { field: '/number', code: 'too-long' },
        { field: '/email', code: 'not-valid' },
      ])
      const { number } = (await newOrder()).order
      for (let time = 0; time < 7; time += 1) expect(await wrong(number, 'amal')).toHaveLength(1)
      expect(await statusOf(number, email)).toBe(200)
    })

    it('a form of another site, and an answer that such a page could read', async () => {
      const { number } = (await newOrder()).order
      const pair = `number=${number}&email=${email}`
      for (const type of ['application/x-www-form-urlencoded', 'text/plain', 'multipart/form-data; boundary=x']) {
        const headers = { 'content-type': type, origin: 'https://elsewhere.example' }
        const answer = await app.inject({ method: 'POST', url: '/api/shop/ziwi/orders/follow', headers, payload: pair })
        expect(answer.statusCode, type).toBe(415)
        expect(answer.body).not.toContain(email)
      }
      const answer = await ask(number, email, { origin: 'https://elsewhere.example' })
      expect(answer.headers).not.toHaveProperty('access-control-allow-origin')
      // Nor is there a question that carries both in its address.
      expect((await app.inject(`/api/shop/ziwi/orders/follow?${pair}`)).statusCode).toBe(404)
    })
  })

  it('leaves neither in the log nor in an error, also when the database fails or the body is broken', async () => {
    const { number } = (await newOrder()).order
    const written: string[] = []
    const keep = (chunk: unknown) => written.push(String(chunk)) > 0
    const spies = [process.stdout, process.stderr].map((out) => vi.spyOn(out, 'write').mockImplementation(keep))
    app.useLogger(new ConsoleLogger())
    // The question fails, with the number among its values.
    await pool.query('ALTER TABLE order_address RENAME COLUMN town TO place')
    try {
      const failed = await ask(number, email)
      expect(failed.statusCode).toBe(500)
      const headers = { 'content-type': 'application/json' }
      const payload = `{"email":"${email}","number":"${number}",`
      const broken = await app.inject({ method: 'POST', url: '/api/shop/ziwi/orders/follow', headers, payload })
      expect(broken.statusCode).toBe(400)
      await ask(NO_NUMBER, NOBODY)
      expect(written.join('')).toContain('POST /api/shop/ziwi/orders/follow')
      for (const text of [written.join(''), failed.body, broken.body]) {
        for (const typed of [number, number.replace('-', ''), 'amal', NO_NUMBER, NOBODY])
          expect(text).not.toContain(typed)
      }
    } finally {
      await pool.query('ALTER TABLE order_address RENAME COLUMN place TO town')
      app.useLogger(false)
      for (const spy of spies) spy.mockRestore()
    }
  })
})
