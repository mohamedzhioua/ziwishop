import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { ConsoleLogger } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { COUNTRIES } from '../src/countries.js'
import { Database } from '../src/database/database.js'
import { fillIn } from '../src/fill-in.js'
import { markOf, type Seen } from '../src/modules/bag/mark.js'
import { StockService } from '../src/modules/stock/stock.service.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser, inBag, type Opened } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits, withoutHurry } from './support/meeting.js'
import { expectSums, withoutItsCheck } from './support/promises.js'
import { giveRule, payingIn } from './support/purchase.js'

const MINUTE = 60_000
/** What each coat costs in Tunisia. */
const PRICE = inEachCurrency(5900).TND
const refused = (...fields: [field: string, code: string][]) => ({
  type: '/problems/refused',
  status: 409,
  fields: fields.map(([field, code]) => ({ field, code })),
})
/** What a checkout says for two minutes after its end, and when they are over. */
const overSince = (end: Date) => ({
  type: '/problems/checkout-over',
  status: 409,
  until: new Date(end.getTime() + 2 * MINUTE).toISOString(),
})
const fingerprint = (cookie: string) => createHash('sha256').update(cookie.slice('bag-ziwi='.length)).digest('hex')

describe('the checkout', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let buyer: ReturnType<typeof browser>
  let coats = 0
  /** The codes of a new coat for each test, in S, M and L, at one price. There are 5 pieces of each. */
  let small: string
  let medium: string
  let large: string

  /** Everybody here buys in Tunisia, where one can. */
  const newBuyer = (cookie = '') => browser(app, cookie, 'tn')
  const setPieces = (code: string, pieces: number) =>
    pool.query(`UPDATE stock SET pieces = $2 WHERE variant_id = (SELECT id FROM variant WHERE code = $1)`, [
      code,
      pieces,
    ])
  /** How many pieces of a variant are promised in all. */
  const promised = async (code: string) => {
    const line = 'SELECT promised FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = $1)'
    return (await pool.query<{ promised: number }>(line, [code])).rows[0]!.promised
  }
  /** What the bag of this buyer holds promised, by code, and until when. */
  const held = async ({ cookie } = buyer, country = 'tn') => {
    const rows = `SELECT code, held.pieces, until FROM promised_pieces AS held
      JOIN bag ON bag.id = holder JOIN variant ON variant.id = variant_id
      WHERE fingerprint = $1 AND country = $2 ORDER BY code`
    return (
      await pool.query<{ code: string; pieces: number; until: Date }>(rows, [fingerprint(cookie), country])
    ).rows.map(({ code, pieces, until }) => [code, pieces, until.toISOString()])
  }
  const endOf = async ({ cookie } = buyer) => {
    const end = 'SELECT checkout_ends AS ends FROM bag WHERE fingerprint = $1'
    return (await pool.query<{ ends: Date | null }>(end, [fingerprint(cookie)])).rows[0]?.ends ?? null
  }
  /** As if so much time had gone by that the checkout of this buyer ended so many seconds ago. */
  const endedAgo = async (seconds: number, { cookie } = buyer) => {
    const own = [fingerprint(cookie), new Date(Date.now() - seconds * 1000)]
    await pool.query('UPDATE bag SET checkout_ends = $2 WHERE fingerprint = $1', own)
    const rows = 'UPDATE promised_pieces SET until = $2 WHERE holder IN (SELECT id FROM bag WHERE fingerprint = $1)'
    await pool.query(rows, own)
  }
  const job = () => app.get(StockService, { strict: false }).freeWhatRanOut(new Date())
  const holdsBag = ({ cookie } = buyer) => `SELECT 1 FROM bag WHERE fingerprint = '${fingerprint(cookie)}' FOR UPDATE`
  const holdsStock = (code: string) =>
    `SELECT 1 FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = '${code}') FOR UPDATE`
  /** Whether somebody holds this row, so that nobody else can change it now. */
  const isHeld = async (table: string, where: string, value: string) =>
    (await pool.query(`SELECT 1 FROM ${table} WHERE ${where} = $1 FOR UPDATE SKIP LOCKED`, [value])).rowCount === 0

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    await withoutItsCheck(pool)
  })
  beforeEach(async () => {
    coats += 1
    ;[small, medium, large] = ['S', 'M', 'L'].map((size) => `COAT-${coats}-${size}`) as [string, string, string]
    const variants = [small, medium, large].map((code) => ({
      size: code.at(-1)!,
      code,
      prices: inEachCurrency(5900),
    }))
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 5)
    buyer = newBuyer()
  })
  afterEach(() => expectSums(pool))
  afterAll(() => app.close())

  describe('opens', () => {
    it('with a promise for every piece, and gives out the key, the mark, the end and the bag of that moment', async () => {
      await buyer.add(small, 2)
      await buyer.add(medium)
      const before = Date.now()
      const answer = await buyer.checkout()
      const after = Date.now()

      expect(answer.statusCode, answer.body).toBe(200)
      expect(answer.headers['cache-control']).toBe('no-store')
      const { key, seen, ends, bag } = answer.json<Opened>()
      const { rows } = await pool.query('SELECT id FROM bag WHERE fingerprint = $1', [fingerprint(buyer.cookie)])
      expect(rows).toEqual([{ id: key }])
      expect(seen).toMatch(/^[0-9a-f]{64}$/)
      expect(Date.parse(ends)).toBeGreaterThanOrEqual(before + 15 * MINUTE)
      expect(Date.parse(ends)).toBeLessThanOrEqual(after + 15 * MINUTE)
      expect(await held()).toEqual([
        [medium, 1, ends],
        [small, 2, ends],
      ])
      expect(bag).toMatchObject({
        lines: [
          { code: small, pieces: 2, problem: null, price: { amount: PRICE } },
          { code: medium, pieces: 1, problem: null },
        ],
        pieces: 3,
        subtotal: { amount: 3 * PRICE, currency: 'TND' },
      })
      expect(bag).toEqual(await buyer.read())
    })

    it('for 5 of the 50 who want 5 pieces at once. The 45 others hear `not-enough`, and hold nothing', async () => {
      const buyers = Array.from({ length: 50 }, () => newBuyer())
      for (let at = 0; at < 50; at += 10) {
        await Promise.all(buyers.slice(at, at + 10).map((one) => one.add(small)))
      }
      const other = await pool.connect()
      const answers = await withoutHurry(async () => {
        await other.query('BEGIN')
        await other.query(holdsStock(small))
        // There are ten connections for saves. The other 40 would wait for one from the start, and give up after four seconds.
        const first = Promise.all(buyers.slice(0, 10).map((one) => one.checkout()))
        const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000 }).toBe(10)
        const others = Promise.all(buyers.slice(10).map((one) => one.checkout()))
        await other.query('COMMIT')
        return [...(await first), ...(await others)]
      }).finally(() => other.release(true))

      const late = answers.filter(({ statusCode }) => statusCode !== 200)
      expect({ may: answers.length - late.length, promised: await promised(small) }).toEqual({ may: 5, promised: 5 })
      expect(late.map((answer) => answer.json<object>())).toEqual(
        Array.from({ length: 45 }, () => expect.objectContaining(refused(['/lines/0/pieces', 'not-enough'])) as object),
      )
      const ends = await Promise.all(buyers.map((one) => endOf(one)))
      expect(ends.filter((end) => end !== null)).toHaveLength(5)
    })

    it('for every piece or for none, and each line that is in the way is named', async () => {
      for (const code of [small, medium, large]) await buyer.add(code, 2)
      await pool.query('UPDATE variant SET for_sale = false WHERE code = $1', [small])
      await setPieces(medium, 1)
      await setPieces(large, 5)

      expect((await buyer.checkout()).json()).toMatchObject(
        refused(['/lines/0/code', 'unknown'], ['/lines/1/pieces', 'not-enough']),
      )
      expect(await held()).toEqual([])
      // No minute has begun.
      expect(await endOf()).toBeNull()
      expect(await promised(large)).toBe(0)

      await pool.query('UPDATE variant SET for_sale = false WHERE code = ANY($1)', [[medium, large]])
      expect((await buyer.checkout()).json()).toMatchObject(
        refused(['/lines/0/code', 'unknown'], ['/lines/1/code', 'unknown'], ['/lines/2/code', 'unknown']),
      )
      expect(await endOf()).toBeNull()
    })

    it('for no empty bag, and makes none', async () => {
      const nothing = refused(['/lines', 'missing'])
      expect((await buyer.checkout()).json()).toMatchObject(nothing)
      const newcomer = newBuyer(`bag-ziwi=${'n'.repeat(43)}`)
      expect((await newcomer.checkout()).json()).toMatchObject(nothing)
      const { rowCount } = await pool.query('SELECT 1 FROM bag WHERE fingerprint = $1', [fingerprint(newcomer.cookie)])
      expect(rowCount).toBe(0)

      await buyer.add(small)
      await buyer.set(small, 0)
      const answer = await buyer.checkout()
      expect(answer.json()).toMatchObject(nothing)
      expect(answer.headers['cache-control']).toBe('no-store')
      expect(await endOf()).toBeNull()
    })

    it('in each country by itself: what the bag of one holds is not free for the bag of the other', async () => {
      await setPieces(small, 1)
      await buyer.add(small, 1, { country: 'tn' })
      await buyer.add(small, 1, { country: 'fr' })
      await giveRule(pool, 'fr')
      const french = await payingIn('fr', () => buyer.opened({ country: 'fr' }))

      expect((await buyer.read({ country: 'fr' })).lines[0]!.problem).toBeNull()
      expect((await buyer.read({ country: 'tn' })).lines[0]!.problem).toBe('sold-out')
      expect((await buyer.checkout({ country: 'tn' })).statusCode).toBe(409)
      await setPieces(small, 2)
      expect((await buyer.opened({ country: 'tn' })).key).not.toBe(french.key)
      expect(await held(buyer, 'tn')).toHaveLength(1)
    })

    it('for no page of another site: a form cannot send `PUT`, and nobody else is told that he may', async () => {
      await buyer.add(small)
      const address = '/api/shop/ziwi/bag/checkout?country=tn&language=en'
      // The forms themselves are refused for the whole API (`bag.test`). But a page can also send a `POST` of nothing, which has
      // no type, and need not ask first.
      const nothing = await app.inject({ method: 'POST', url: address, headers: { cookie: buyer.cookie } })
      expect(nothing.statusCode).toBe(404)
      // A script has to ask first whether it may, and a browser goes no further without this word.
      const asks = { origin: 'https://other.example', 'access-control-request-method': 'PUT' }
      const answer = await app.inject({ method: 'OPTIONS', url: address, headers: asks })
      expect(answer.headers['access-control-allow-origin']).toBeUndefined()
      expect(await held()).toEqual([])
    })
  })

  describe('for whoever holds the last piece', () => {
    beforeEach(async () => {
      await setPieces(small, 1)
      await buyer.add(small)
    })

    it('stays in reach: it is in their bag and can be bought, while everybody else reads "sold out"', async () => {
      const other = newBuyer()
      await other.add(small)
      const first = await buyer.opened()

      const page = await app.inject(`/api/shop/ziwi/products/coat-${coats}-navy?country=tn&language=en`)
      const { variants } = page.json<{ colour: { variants: { soldOut: boolean }[] } }>().colour
      expect(variants.map(({ soldOut }) => soldOut)).toEqual([true, false, false])
      expect(await other.read()).toMatchObject({ lines: [{ code: small, problem: 'sold-out' }], pieces: 0 })
      expect((await other.checkout()).json()).toMatchObject(refused(['/lines/0/pieces', 'not-enough']))

      expect(await buyer.read()).toMatchObject({ lines: [{ code: small, problem: null }], pieces: 1 })
      expect(await buyer.opened()).toEqual(first)
    })

    it('counts as free when the bag changes: with one more piece there, two can be had, and three cannot', async () => {
      await buyer.opened()
      expect((await buyer.add(small)).json()).toMatchObject(refused(['/pieces', 'not-enough']))
      await setPieces(small, 2)
      expect((await buyer.set(small, 3)).json()).toMatchObject(refused(['/pieces', 'not-enough']))
      const answer = await buyer.add(small)
      expect(answer.statusCode, answer.body).toBe(200)
      expect(answer.json()).toMatchObject({ lines: [{ pieces: 2, problem: null }], pieces: 2 })
      expect((await buyer.opened()).bag.pieces).toBe(2)
    })
  })

  describe('gives 15 minutes, and', () => {
    it('20 reloads bring no second more, and no second piece', async () => {
      await buyer.add(small, 2)
      const first = await buyer.opened()
      for (let times = 0; times < 20; times += 1) expect(await buyer.opened()).toEqual(first)

      expect(await held()).toEqual([[small, 2, first.ends]])
      expect(await promised(small)).toBe(2)
    })

    it.each<[string, () => Promise<unknown>]>([
      ['two that open it for the first time', () => Promise.resolve()],
      [
        'two that open it anew, two minutes after its end',
        async () => {
          await buyer.opened()
          await endedAgo(120)
        },
      ],
    ])('%s at the same moment get the same end', async (_, begin) => {
      await buyer.add(small)
      await begin()
      const open = () => buyer.checkout()
      const answers = await savesDuring(pool, holdsBag(), [open, open], 'ROLLBACK')

      const [one, two] = answers.map((answer) => answer.json<Opened>())
      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect(Date.parse(one!.ends)).toBeGreaterThan(Date.now() + 14 * MINUTE)
      expect(two).toEqual(one)
      expect(await held()).toEqual([[small, 1, one!.ends]])
    })

    it('for two minutes after the end it promises nothing, however often it is asked, so others have their turn', async () => {
      await setPieces(small, 1)
      await buyer.add(small)
      const { ends } = await buyer.opened()
      await endedAgo(1)
      const end = (await endOf())!
      const over = overSince(end)
      for (let times = 0; times < 20; times += 1) expect((await buyer.checkout()).json()).toMatchObject(over)
      const open = () => buyer.checkout()
      const answers = await savesDuring(pool, holdsBag(), [open, open], 'ROLLBACK')
      expect(answers.map((answer) => answer.json<object>())).toEqual([
        expect.objectContaining(over),
        expect.objectContaining(over),
      ])
      // Its row is the business of the job. Until that has come, the piece is held, as every other.
      expect(await held()).toEqual([[small, 1, end.toISOString()]])
      await job()
      expect(await held()).toEqual([])

      // A change of the bag does not shorten the two minutes, and brings none of the first fifteen back.
      await buyer.add(medium)
      await buyer.set(small, 0)
      await buyer.add(small)
      expect((await buyer.checkout()).json()).toMatchObject(over)
      expect(await endOf()).toEqual(end)

      const other = newBuyer()
      await other.add(small)
      expect((await other.checkout()).statusCode).toBe(200)
      await other.set(small, 0)

      await endedAgo(110)
      expect((await buyer.checkout()).json()).toMatchObject(overSince((await endOf())!))
      await endedAgo(120)
      const anew = await buyer.opened()
      expect(Date.parse(anew.ends)).toBeGreaterThanOrEqual(Date.parse(ends))
      expect(await held()).toEqual([
        [medium, 1, anew.ends],
        [small, 1, anew.ends],
      ])
    })

    it('opening it is no change of the bag: its 30 days go on, and no cookie comes', async () => {
      await buyer.add(small)
      const own = [fingerprint(buyer.cookie)]
      await pool.query(`UPDATE bag SET changed_at = now() - interval '9 days' WHERE fingerprint = $1`, own)
      const answer = await buyer.checkout()

      expect(answer.statusCode).toBe(200)
      expect(answer.headers['set-cookie']).toBeUndefined()
      const { rows } = await pool.query(`SELECT changed_at < now() - interval '8 days' AS is_old FROM bag
        WHERE fingerprint = '${own[0]!}'`)
      expect(rows).toEqual([{ is_old: true }])
    })
  })

  describe('is given up by a change of the bag', () => {
    it.each<[string, () => PromiseLike<{ statusCode: number }>]>([
      ['more of a piece', () => buyer.add(small)],
      ['fewer of it', () => buyer.set(small, 1)],
      ['another piece', () => buyer.add(large)],
      ['one piece less', () => buyer.set(medium, 0)],
    ])('%s: all its pieces are free, and the first end stays for the next time', async (_, change) => {
      await buyer.add(small, 2)
      await buyer.add(medium)
      const { ends } = await buyer.opened()
      expect((await change()).statusCode).toBe(200)

      expect(await held()).toEqual([])
      expect(await promised(small)).toBe(0)
      const again = await buyer.opened()
      expect(again.ends).toBe(ends)
      expect(await held()).toEqual(
        inBag(again.bag)
          .map(([code, pieces]) => [code, pieces, ends])
          .toSorted(([a], [b]) => (a! < b! ? -1 : 1)),
      )
    })

    it('but not by one that is refused, by the number that is there already, or by a look', async () => {
      await buyer.add(small, 2)
      const { ends } = await buyer.opened()
      expect((await buyer.set(small, 11)).statusCode).toBe(409)
      expect((await buyer.add('NO-SUCH-CODE')).statusCode).toBe(409)
      expect((await buyer.set(small, 2)).statusCode).toBe(200)
      expect((await buyer.set(large, 0)).statusCode).toBe(200)
      await buyer.read()

      expect(await held()).toEqual([[small, 2, ends]])
    })

    it('in the same transaction: when it cannot be given up, the bag stays as it was', async () => {
      await buyer.add(small, 2)
      const { ends } = await buyer.opened()
      // The database refuses the lower number of promised pieces, and nothing else.
      await pool.query(`ALTER TABLE stock ADD CONSTRAINT never_none CHECK (promised > 0) NOT VALID`)
      try {
        expect((await buyer.set(small, 1)).statusCode).toBe(500)
      } finally {
        await pool.query('ALTER TABLE stock DROP CONSTRAINT never_none')
      }
      expect(inBag(await buyer.read())).toEqual([[small, 2]])
      expect(await held()).toEqual([[small, 2, ends]])
    })

    it('that comes at the same moment: whoever is second sees what the first has written', async () => {
      await buyer.add(small, 2)
      const [open, change] = [() => buyer.checkout(), () => buyer.set(small, 3)]
      const first = await savesDuring(pool, holdsBag(), [open, change], 'ROLLBACK')
      expect(first.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      expect(await held()).toEqual([])

      const again = () => buyer.set(small, 1)
      const second = await savesDuring(pool, holdsBag(), [again, open], 'ROLLBACK')
      expect(second.map(({ statusCode }) => statusCode)).toEqual([200, 200])
      const { ends, bag, seen } = second[1]!.json<Opened>()
      expect(inBag(bag)).toEqual([[small, 1]])
      expect(await held()).toEqual([[small, 1, ends]])
      expect((await buyer.opened()).seen).toBe(seen)
    })
  })

  describe('takes', () => {
    it.each<[string, () => PromiseLike<unknown>, boolean]>([
      ['a checkout: the bag, then the stock lines', () => buyer.checkout(), false],
      ['a change with a new line: the bag, its variant, then the stock lines', () => buyer.add(large), true],
    ])('%s', async (_, act, holdsVariant) => {
      await buyer.add(small)
      await buyer.opened()
      await whileItWaits(pool, holdsStock(small), act, async () => {
        expect(await isHeld('bag', 'fingerprint', fingerprint(buyer.cookie))).toBe(true)
        expect(await isHeld('variant', 'code', large)).toBe(holdsVariant)
      })
    })

    it('one connection, that for saves: it opens also while everybody looks at the shop and all others are taken', async () => {
      await buyer.add(small)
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
        const answer = await Promise.race([buyer.checkout(), sleep(3_000, 'still waiting' as const)])
        expect(answer === 'still waiting' ? answer : answer.statusCode).toBe(200)
      } finally {
        letGo()
        await Promise.all(lookers)
      }
    })

    it('no variant: while a save or a file holds one, a checkout of it opens all the same', async () => {
      await buyer.add(small)
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query('SELECT 1 FROM variant WHERE code = $1 FOR UPDATE', [small])
        expect((await buyer.checkout()).statusCode).toBe(200)
      } finally {
        other.release(true)
      }
    })
  })

  describe('gives out a mark of what the buyer saw. It is', () => {
    beforeEach(async () => {
      await buyer.add(small)
      await buyer.add(large)
    })

    it('another one when a size is swapped at the same price, with another number, and at other prices with the same total', async () => {
      const seen = [(await buyer.opened()).seen]
      await buyer.set(small, 0)
      await buyer.add(medium)
      const { seen: swapped, bag } = await buyer.opened()
      expect(bag.subtotal.amount).toBe(2 * PRICE)
      seen.push(swapped)

      await buyer.set(medium, 2)
      seen.push((await buyer.opened()).seen)
      await buyer.set(medium, 1)
      // One coin more for the one and one less for the other: the total is the same.
      await pool.query(
        `INSERT INTO price (variant_id, amount, currency, holds_from)
         SELECT id, CASE code WHEN $1 THEN $4::int + 1 ELSE $4::int - 1 END, 'TND', $3 FROM variant WHERE code IN ($1, $2)`,
        [medium, large, new Date(), PRICE],
      )
      const other = await buyer.opened()
      expect(other.bag.subtotal.amount).toBe(2 * PRICE)
      seen.push(other.seen)
      expect(new Set(seen).size).toBe(4)
    })

    it('the same in another language, and when the same pieces were put in in another order', async () => {
      const { seen } = await buyer.opened()
      expect((await buyer.opened({ language: 'ar' })).seen).toBe(seen)
      await buyer.set(small, 0)
      await buyer.add(small)
      const again = await buyer.opened()
      expect(inBag(again.bag)).toEqual([
        [large, 1],
        [small, 1],
      ])
      expect(again.seen).toBe(seen)
    })
  })

  describe('has another mark', () => {
    const RULE = { delivery: 7000, freeFrom: PRICE + 1, returnDays: 30, returnFee: 5000 }
    /** Whether the mark is still the same after this change of what the country asks for. */
    const staysTheSame = async (change: Partial<typeof RULE>) => {
      await giveRule(pool, 'tn', RULE)
      await buyer.add(small)
      const { seen, bag } = await buyer.opened()
      expect(bag).toMatchObject({ delivery: { amount: 7000, currency: 'TND' }, total: { amount: PRICE + 7000 } })
      await giveRule(pool, 'tn', { ...RULE, ...change })
      return (await buyer.opened()).seen === seen
    }
    afterEach(() => giveRule(pool))

    it.each([
      ['the delivery costs another amount', { delivery: 7001 }],
      ['the delivery of this bag costs nothing any more', { freeFrom: PRICE }],
      ['a return has other days', { returnDays: 14 }],
      ['a return costs another amount', { returnFee: 0 }],
    ])('when %s', async (_, change) => {
      expect(await staysTheSame(change)).toBe(false)
    })

    it('and the page can show what a return asks: the checkout answers the days and the fee that its mark stands for', async () => {
      await giveRule(pool, 'tn', { ...RULE, returnDays: 14 })
      await buyer.add(small)
      const asks = { returnDays: 14, returnFee: { amount: 5000, currency: 'TND' } }
      expect(await buyer.opened()).toMatchObject(asks)
      await giveRule(pool, 'tn', { ...RULE, returnDays: 60, returnFee: 6000 })
      expect(await buyer.opened()).toMatchObject({ returnDays: 60, returnFee: { amount: 6000, currency: 'TND' } })
    })

    it('but not when the delivery is free from another amount on, which this bag does not reach either', async () => {
      expect(await staysTheSame({ freeFrom: PRICE + 2 })).toBe(true)
    })
  })

  it('says what an address must have in this country, beside what every address has', async () => {
    await giveRule(pool, 'fr')
    await giveRule(pool, 'gb')
    for (const [country, addressNeeds] of [
      ['tn', ['phone']],
      ['fr', ['postcode']],
      ['gb', ['postcode']],
    ] as const) {
      await buyer.add(small, 1, { country })
      const opened = await payingIn(country, () => buyer.opened({ country }))
      expect(opened).toMatchObject({ addressNeeds })
    }
  })

  it('leaves its key in no log, also when the database refuses the promise', async () => {
    await buyer.add(small)
    const { key } = await buyer.opened()
    await buyer.add(small)
    // PostgreSQL repeats the whole row of the promise in its error, and in it the holder.
    await pool.query('ALTER TABLE promised_pieces ADD CONSTRAINT never_two CHECK (pieces <> 2) NOT VALID')
    const written: string[] = []
    const keep = (chunk: unknown) => written.push(String(chunk)) > 0
    const spies = [
      vi.spyOn(process.stdout, 'write').mockImplementation(keep),
      vi.spyOn(process.stderr, 'write').mockImplementation(keep),
    ]
    app.useLogger(new ConsoleLogger())
    let failed: Awaited<ReturnType<typeof buyer.checkout>>
    try {
      failed = await buyer.checkout()
    } finally {
      app.useLogger(false)
      for (const spy of spies) spy.mockRestore()
      await pool.query('ALTER TABLE promised_pieces DROP CONSTRAINT never_two')
    }
    expect(failed.statusCode).toBe(500)
    expect(written.join('')).toContain('never_two')
    expect(written.join('')).not.toContain(key)
    expect(failed.body).not.toContain(key)
  })
})

describe('without a database', () => {
  it('the checkout of a browser without a bag is refused, and nobody asks the database', async () => {
    const app = await startApp({ DATABASE_URL: 'postgresql://ziwi:ziwi@127.0.0.1:1/ziwi' })
    try {
      expect((await browser(app).checkout()).json()).toMatchObject(refused(['/lines', 'missing']))
    } finally {
      await app.close()
    }
  })

  it('the mark changes with each single fact, also one that only follows from the others today', () => {
    const coins = (amount: number, currency = 'TND') => ({ amount, currency })
    const line = { variantId: 'a', pieces: 2, price: coins(100) }
    const seen: Seen = { lines: [line], delivery: coins(7), total: coins(207), returnDays: 30, returnFee: coins(5) }
    const others: Partial<Seen>[] = [
      { lines: [{ ...line, variantId: 'b' }] },
      { lines: [{ ...line, pieces: 3 }] },
      { lines: [{ ...line, price: coins(101) }] },
      { delivery: coins(8) },
      { total: coins(208) },
      { total: coins(207, 'EUR') },
      { returnDays: 31 },
      { returnFee: coins(6) },
      // Two facts that change places are two changes.
      { delivery: coins(5), returnFee: coins(7) },
    ]
    const marks = [seen, ...others.map((other) => ({ ...seen, ...other }))].map(markOf)
    expect(new Set(marks).size).toBe(others.length + 1)
    expect(markOf({ ...seen })).toBe(marks[0])
  })

  it('each country has the one tax rate that its prices include, in whole percent. It may be 0', () => {
    const rates = Object.entries(COUNTRIES).map(([country, { taxRate }]) => [country, taxRate])
    expect(rates).toEqual([
      ['tn', 19],
      ['fr', 20],
      ['gb', 20],
    ])
  })
})
