import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { COUNTRIES, type WayToPay } from '../src/countries.js'
import { Database } from '../src/database/database.js'
import { fillIn } from '../src/fill-in.js'
import { markOf } from '../src/modules/bag/mark.js'
import type { Order } from '../src/modules/order/answers.js'
import { newNumber } from '../src/modules/order/number.js'
import { taxIn } from '../src/modules/order/tax.js'
import { StockService } from '../src/modules/stock/stock.service.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser, inBag } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits } from './support/meeting.js'
import { expectSums, letItRunOut, rowsOf } from './support/promises.js'
import { atCheckout, buy, BUYER, giveRule, HERE, press, purchaseOf } from './support/purchase.js'

// The numbers come from chance, but where a test wants one that is taken.
vi.mock('../src/modules/order/number.js', { spy: true })

const refused = (...fields: [field: string, code: string][]) => ({
  type: '/problems/refused',
  status: 409,
  fields: fields.map(([field, code]) => ({ field, code })),
})
const BEING_SAVED = { type: '/problems/being-saved', status: 503 }
const NO_SUCH_KEY = refused(['/key', 'unknown'])
const HIGHEST = 2 ** 31 - 1
const numberIn = (answer: { json: <T>() => T }) => answer.json<Order>().number

describe('an order', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let coats = 0
  /** The codes of a new coat for each test, in S, M and L, at one price. There are 5 pieces of each. */
  let small: string
  let medium: string
  let large: string

  const idOf = async (code: string) =>
    (await pool.query<{ id: string }>('SELECT id FROM variant WHERE code = $1', [code])).rows[0]!.id
  const setPrice = (code: string, amount: number) =>
    pool.query(
      `INSERT INTO price (variant_id, amount, currency, holds_from) SELECT id, $2, 'TND', $3 FROM variant WHERE code = $1`,
      [code, amount, new Date()],
    )
  /** How many rows of everything that a purchase writes there are. */
  const written = async () => {
    const tables = ['"order"', 'order_line', 'order_history', 'payment']
    const counts = tables.map((table) => `(SELECT count(*)::int FROM ${table})`).join(', ')
    return (await pool.query<{ all: number[] }>(`SELECT ARRAY[${counts}] AS all`)).rows[0]!.all
  }
  const orderOf = async (key: string) =>
    (await pool.query<{ id: string }>('SELECT * FROM "order" WHERE key = $1', [key])).rows[0]!
  const holdsBag = (key: string) => `SELECT 1 FROM bag WHERE id = '${key}' FOR UPDATE`
  const holdsStock = (code: string) =>
    `SELECT 1 FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = '${code}') FOR UPDATE`

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  beforeEach(async () => {
    coats += 1
    ;[small, medium, large] = ['S', 'M', 'L'].map((size) => `COAT-${coats}-${size}`) as [string, string, string]
    const variants = [small, medium, large].map((code) => ({ size: code.at(-1)!, code, prices: inEachCurrency(5900) }))
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 5)
  })
  afterEach(() => expectSums(pool))
  afterAll(() => app.close())

  describe('is made of the bag', () => {
    it('with its lines, its payment and the first line of its history. The bag is gone, and those of other countries stay', async () => {
      const { buyer, opened, press } = await atCheckout(app, [
        [small, 2],
        [large, 1],
      ])
      await buyer.add(medium, 1, { country: 'fr' })
      const before = Date.now()
      const answer = await press()
      expect(answer.statusCode, answer.body).toBe(200)
      expect(answer.headers['cache-control']).toBe('no-store')

      const order = await orderOf(opened.key)
      expect(order).toMatchObject({
        fingerprint: createHash('sha256').update(buyer.cookie.slice('bag-ziwi='.length)).digest('hex'),
        number: numberIn(answer),
        country: 'tn',
        language: 'en',
        needs_call: true,
        payment_state: 'waiting',
        delivery_state: 'not-sent',
        confirmed_at: null,
        cancelled_at: null,
      })
      const { rows: history } = await pool.query<{ event: string; moment: Date; who: null }>(
        'SELECT event, moment, who FROM order_history WHERE order_id = $1',
        [order.id],
      )
      expect(history).toEqual([{ event: 'ordered', moment: expect.any(Date) as Date, who: null }])
      expect(history[0]!.moment.getTime()).toBeGreaterThanOrEqual(before)
      expect(history[0]!.moment.getTime()).toBeLessThanOrEqual(Date.now())
      const { rows: payments } = await pool.query('SELECT way, state, currency FROM payment WHERE order_id = $1', [
        order.id,
      ])
      expect(payments).toEqual([{ way: 'cash', state: 'waiting', currency: 'TND' }])

      expect((await buyer.read(HERE)).lines).toEqual([])
      expect(inBag(await buyer.read({ country: 'fr' }))).toEqual([[medium, 1]])
      // The next bag of this browser has another key.
      await buyer.add(medium, 1, HERE)
      expect((await buyer.opened(HERE)).key).not.toBe(opened.key)
    })

    it('and takes its promise over, without an end: the job leaves it, long after the 15 minutes', async () => {
      const { opened, press } = await atCheckout(app, [
        [small, 1],
        [medium, 2],
      ])
      // Too late, and the job had not come yet. So the pieces are still there for this buyer.
      await letItRunOut(pool, opened.key)
      expect((await press()).statusCode).toBe(200)
      await app.get(StockService, { strict: false }).freeWhatRanOut(new Date(Date.now() + 24 * 60 * 60_000))

      expect(await rowsOf(pool, opened.key)).toEqual([])
      expect(await rowsOf(pool, (await orderOf(opened.key)).id)).toEqual([
        { variantId: await idOf(small), pieces: 1, ends: false },
        { variantId: await idOf(medium), pieces: 2, ends: false },
      ])
    })

    it('has a number that a person can read out, and never one that is taken', async () => {
      const { order } = await buy(app, [[small, 1]])
      expect(order.number).toMatch(/^[2-9CDFHJKMNPQRTVWX]{4}-[2-9CDFHJKMNPQRTVWX]{4}$/)
      vi.mocked(newNumber).mockReturnValueOnce(order.number)
      expect((await buy(app, [[small, 1]])).order.number).not.toBe(order.number)
    })

    it('of ten pieces at the highest price: such a sum fits into its columns and into the answer', async () => {
      await setPrice(small, HIGHEST)
      await setPrice(medium, HIGHEST)
      await pool.query('UPDATE stock SET pieces = 10 WHERE variant_id = ANY($1)', [
        [await idOf(small), await idOf(medium)],
      ])
      const { opened, order } = await buy(app, [
        [small, 10],
        [medium, 10],
      ])
      const total = 20 * HIGHEST
      expect(opened.bag.subtotal.amount).toBe(total)
      expect(order.total).toEqual({ amount: total, currency: 'TND' })
      const { id } = await orderOf(opened.key)
      const { rows } = await pool.query(
        `SELECT tax::text, amount::text FROM order_line JOIN payment USING (order_id) WHERE order_id = $1 ORDER BY place`,
        [id],
      )
      // 21474836470 * 19 / 119 is 3428755402.77
      const line = { tax: '3428755403', amount: String(total) }
      expect(rows).toEqual([line, line])
    })
  })

  describe('is made once for a key', () => {
    it('sent again it gets the same number, and another browser learns nothing from it', async () => {
      const { buyer, opened, order, press: again } = await buy(app, [[small, 1]])
      const before = await written()
      expect((await again()).json()).toEqual(order)
      // Also with another language, or another mark: what was bought is bought.
      const other = { ...purchaseOf(opened), seen: 'f'.repeat(64) }
      expect((await press(app, buyer, other, { language: 'fr' })).json()).toEqual(order)

      const thief = await atCheckout(app, [[medium, 1]])
      const invented = await press(app, buyer, { ...purchaseOf(opened), key: randomUUID() })
      expect(invented.json()).toMatchObject(NO_SUCH_KEY)
      for (const cookie of [thief.buyer.cookie, `bag-ziwi=${'n'.repeat(43)}`, '']) {
        const stolen = await press(app, { cookie }, purchaseOf(opened))
        expect(stolen.body).toBe(invented.body)
        expect(stolen.headers['cache-control']).toBe('no-store')
      }
      expect(await written()).toEqual(before)
    })

    it('a key of another browser buys nothing, also before its bag is bought', async () => {
      const { buyer, opened, press: own } = await atCheckout(app, [[small, 1]])
      const thief = await atCheckout(app, [[small, 1]])
      expect((await press(app, thief.buyer, purchaseOf(opened))).json()).toMatchObject(NO_SUCH_KEY)
      // Nor does it count in another country, once one can pay there.
      const there: { waysToPay: readonly WayToPay[] } = COUNTRIES.fr
      there.waysToPay = ['cash']
      try {
        expect((await press(app, buyer, purchaseOf(opened), { country: 'fr' })).json()).toMatchObject(NO_SUCH_KEY)
      } finally {
        there.waysToPay = []
      }
      expect((await own()).statusCode).toBe(200)
    })

    it('pressed twice at the same moment, both get one number', async () => {
      const { opened, press } = await atCheckout(app, [[small, 1]])
      const [orders] = await written()
      const answers = await savesDuring(pool, holdsBag(opened.key), [press, press], 'ROLLBACK')
      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect(numberIn(answers[1]!)).toBe(numberIn(answers[0]!))
      expect((await written())[0]).toBe(orders! + 1)
    })

    it('and what comes at the same moment finds no bag any more: a new piece begins another one, a checkout has nothing', async () => {
      for (const next of ['add', 'checkout'] as const) {
        const { buyer, opened, press } = await atCheckout(app, [[small, 1]])
        const [orders] = await written()
        const act = { add: () => buyer.add(medium, 1, HERE), checkout: () => buyer.checkout(HERE) }[next]
        const [bought, second] = await savesDuring(pool, holdsBag(opened.key), [press, act], 'ROLLBACK')
        expect(bought!.statusCode, bought!.body).toBe(200)
        expect((await written())[0]).toBe(orders! + 1)
        expect(await rowsOf(pool, opened.key)).toEqual([])
        if (next === 'add') expect(second!.statusCode, second!.body).toBe(200)
        else expect(second!.json()).toMatchObject(refused(['/lines', 'missing']))
        expect(inBag(await buyer.read(HERE))).toEqual(next === 'add' ? [[medium, 1]] : [])
      }
    })
  })

  describe('is refused, and nothing is written,', () => {
    /** The purchase is refused, the bag and what it holds stay as they were. */
    async function expectNothing(
      made: Awaited<ReturnType<typeof atCheckout>>,
      answer: object,
      change: () => Promise<unknown>,
    ) {
      await change()
      const before = {
        written: await written(),
        bag: await made.buyer.read(HERE),
        rows: await rowsOf(pool, made.opened.key),
      }
      expect((await made.press()).json()).toMatchObject(answer)
      expect({
        written: await written(),
        bag: await made.buyer.read(HERE),
        rows: await rowsOf(pool, made.opened.key),
      }).toEqual(before)
    }
    const CHANGED = refused(['/seen', 'changed'])

    it('when M was swapped for L at the same price in a second tab', async () => {
      const made = await atCheckout(app, [[medium, 1]])
      await expectNothing(made, CHANGED, async () => {
        await made.buyer.set(medium, 0, HERE)
        await made.buyer.add(large, 1, HERE)
      })
      // Seen again, it can be bought.
      const again = await made.buyer.opened(HERE)
      expect((await press(app, made.buyer, purchaseOf(again))).statusCode).toBe(200)
    })

    it('when a price is another one', async () => {
      const made = await atCheckout(app, [[medium, 1]])
      await expectNothing(made, CHANGED, () => setPrice(medium, 1))
    })

    it.each([
      ['the delivery costs more', { delivery: 7001 }],
      ['the delivery costs less', { delivery: 0 }],
      ['fewer days are left for a return', { returnDays: 14 }],
      ['a return costs more', { returnFee: 5001 }],
    ])('when %s since the checkout opened', async (_, change) => {
      const rule = { delivery: 7000, freeFrom: HIGHEST, returnDays: 30, returnFee: 5000 }
      await giveRule(pool, 'tn', rule)
      try {
        const made = await atCheckout(app, [[medium, 1]])
        await expectNothing(made, CHANGED, () => giveRule(pool, 'tn', { ...rule, ...change }))
        const again = await made.buyer.opened(HERE)
        expect((await press(app, made.buyer, purchaseOf(again))).statusCode).toBe(200)
      } finally {
        await giveRule(pool)
      }
    })

    it('when the bag is empty by now, also with the mark of nothing', async () => {
      const made = await atCheckout(app, [[medium, 1]])
      await expectNothing(made, CHANGED, () => made.buyer.set(medium, 0, HERE))
      const nothing = { lines: [], delivery: { amount: 0, currency: 'TND' }, total: { amount: 0, currency: 'TND' } }
      const seen = markOf({ ...nothing, returnDays: 30, returnFee: { amount: 0, currency: 'TND' } })
      const answer = await press(app, made.buyer, purchaseOf({ ...made.opened, seen }))
      expect(answer.json()).toMatchObject(CHANGED)
    })

    it('when a size is not sold any more. The line is named', async () => {
      const made = await atCheckout(app, [
        [small, 1],
        [medium, 1],
      ])
      await expectNothing(made, refused(['/lines/1/code', 'unknown']), () =>
        pool.query('UPDATE variant SET for_sale = false WHERE code = $1', [medium]),
      )
    })

    it('when somebody else has a piece by now. The line is named, and the bag keeps the others', async () => {
      const made = await atCheckout(app, [
        [small, 1],
        [medium, 2],
      ])
      await expectNothing(made, refused(['/lines/1/pieces', 'not-enough']), async () => {
        await letItRunOut(pool, made.opened.key)
        await app.get(StockService, { strict: false }).freeWhatRanOut(new Date())
        await buy(app, [[medium, 4]])
      })
    })

    it('when its last step fails. The same press works once that is repaired', async () => {
      const made = await atCheckout(app, [[small, 1]])
      await pool.query(`ALTER TABLE payment ADD CONSTRAINT never CHECK (way = 'never') NOT VALID`)
      try {
        await expectNothing(made, { status: 500 }, () => Promise.resolve())
      } finally {
        await pool.query('ALTER TABLE payment DROP CONSTRAINT never')
      }
      expect((await made.press()).statusCode).toBe(200)
    })

    it('in a country without a way to pay', async () => {
      const buyer = browser(app)
      await buyer.add(small, 1, { country: 'fr' })
      // It has no checkout there, so nobody gets a key and a mark. Somebody who has both all the same is refused too.
      expect((await buyer.checkout({ country: 'fr' })).statusCode).toBe(409)
      const own = [createHash('sha256').update(buyer.cookie.slice('bag-ziwi='.length)).digest('hex')]
      const { rows } = await pool.query<{ id: string }>('SELECT id FROM bag WHERE fingerprint = $1', own)
      const before = await written()
      const sent = purchaseOf({ key: rows[0]!.id, seen: 'f'.repeat(64) })
      const answer = await press(app, buyer, sent, { country: 'fr' })
      expect(answer.json()).toMatchObject(refused(['/wayToPay', 'unknown']))
      expect(await written()).toEqual(before)
      expect((await buyer.read({ country: 'fr' })).pieces).toBe(1)
    })

    it('when something is missing or not well formed, each at its field', async () => {
      const wrong = (sent: object) => press(app, { cookie: '' }, sent)
      expect((await wrong({})).json()).toMatchObject({
        type: '/problems/wrong-value',
        fields: [
          { field: '/key', code: 'missing' },
          { field: '/seen', code: 'missing' },
          { field: '/wayToPay', code: 'missing' },
          ...Object.keys(BUYER).map((field) => ({ field: `/${field}`, code: 'missing' })),
        ],
      })
      expect((await wrong({ ...BUYER, key: 'K7MP', seen: 7, wayToPay: 'shells' })).json()).toMatchObject({
        fields: [
          { field: '/key', code: 'not-valid' },
          { field: '/seen', code: 'not-valid' },
          { field: '/wayToPay', code: 'unknown' },
        ],
      })
    })
  })

  describe('takes', () => {
    it('the bag, its variants by id, then the stock lines', async () => {
      const { opened, press } = await atCheckout(app, [
        [medium, 1],
        [small, 1],
      ])
      /** Whether nobody can change this row now. */
      const isHeld = async (table: string, id: string) =>
        (await pool.query(`SELECT 1 FROM ${table} WHERE id = $1 FOR UPDATE SKIP LOCKED`, [id])).rowCount === 0
      const variants = [await idOf(small), await idOf(medium)]
      const answer = await whileItWaits(pool, holdsStock(small), press, async () => {
        expect(await isHeld('bag', opened.key)).toBe(true)
        for (const id of variants) expect(await isHeld('variant', id)).toBe(true)
      })
      expect(answer.statusCode).toBe(200)
    })

    it('no connection to wait with: while a file changes a variant, all who buy it hear so at once, and then buy it', async () => {
      const made = await Promise.all(
        Array.from({ length: 5 }, () =>
          atCheckout(app, [
            [small, 1],
            [medium, 1],
          ]),
        ),
      )
      const others = await atCheckout(app, [[large, 1]])
      const file = await pool.connect()
      try {
        await file.query('BEGIN')
        await file.query('SELECT 1 FROM variant WHERE code = $1 FOR UPDATE', [medium])
        // Twenty in all, for ten connections. If one of them waited, this would not be over while the file is.
        const from = performance.now()
        const answers = await Promise.all(
          made.flatMap(({ press }) => [press, press, press, press]).map((press) => press()),
        )
        expect(answers.map((answer) => answer.json<object>())).toEqual(
          Array.from({ length: 20 }, () => expect.objectContaining(BEING_SAVED) as object),
        )
        expect((await others.press()).statusCode).toBe(200)
        expect(performance.now() - from).toBeLessThan(3_500)
      } finally {
        file.release(true)
      }
      for (const { opened, press } of made) {
        expect(await rowsOf(pool, opened.key)).toHaveLength(2)
        expect((await press()).statusCode).toBe(200)
      }
    })

    it('one connection, that for saves: it goes through also while all others are taken, and so does a second press', async () => {
      const { press } = await atCheckout(app, [[small, 1]], { language: 'fr' })
      const { client } = app.get(Database)
      let [taken, letGo] = [0, () => {}]
      const until = new Promise<void>((done) => (letGo = done))
      const lookers = Array.from({ length: 10 }, () =>
        client.transaction(async (tx) => {
          await tx.orm.public.Size.select('id').first()
          taken += 1
          await until
        }),
      )
      try {
        await expect.poll(() => taken, { timeout: 10_000 }).toBe(10)
        for (let times = 0; times < 2; times += 1) {
          const answer = await Promise.race([press(), sleep(3_000, 'still waiting' as const)])
          expect(answer === 'still waiting' ? answer : answer.statusCode).toBe(200)
        }
      } finally {
        letGo()
        await Promise.all(lookers)
      }
    })
  })
})

describe('without a database', () => {
  it('the purchase of a browser without a bag is refused, and nobody asks the database', async () => {
    const app = await startApp({ DATABASE_URL: 'postgresql://ziwi:ziwi@127.0.0.1:1/ziwi' })
    try {
      const sent = purchaseOf({ key: randomUUID(), seen: 'f'.repeat(64) })
      expect((await press(app, browser(app), sent)).json()).toMatchObject(NO_SUCH_KEY)
    } finally {
      await app.close()
    }
  })

  it.each([
    { amount: 11900, rate: 19, tax: 1900 },
    { amount: 5900, rate: 20, tax: 983 },
    // Exactly half a coin goes up.
    { amount: 3, rate: 20, tax: 1 },
    { amount: 9, rate: 20, tax: 2 },
    { amount: 1, rate: 19, tax: 0 },
    { amount: 5900, rate: 0, tax: 0 },
  ])('of $amount coins with a rate of $rate percent, $tax are tax', ({ amount, rate, tax }) => {
    expect(taxIn(amount, rate)).toBe(tax)
  })
})
