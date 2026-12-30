import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { StockService } from '../../src/modules/stock/stock.service.js'
import { inEachCurrency, plainProduct, startApp } from '../support/app.js'
import { browser, type Opened } from '../support/browser.js'
import { useDatabase } from '../support/database.js'
import { expectSums, withoutItsCheck } from '../support/promises.js'
import { HERE, press, purchaseOf } from '../support/purchase.js'

type Answer = Awaited<ReturnType<typeof press>>
const BUYERS = 50
const PIECES = 5
/** What a late buyer hears, and nothing else: no piece of the one line in the bag is left. */
const NOT_ENOUGH = {
  type: '/problems/refused',
  status: 409,
  fields: [{ field: '/lines/0/pieces', code: 'not-enough' }],
}

// The test of step 3 (owner decision 0009). Its numbers never change. Everything goes through the routes, with the time that a
// save really has: nobody here waits longer than a buyer would.
describe(
  '50 at once want 5 pieces: 5 orders, no free piece is left, and 45 hear that none is',
  { tags: ['database'] },
  () => {
    const { url, pool } = useDatabase()
    let app: NestFastifyApplication
    let coats = 0
    let code: string
    /** Each has a browser and a bag of their own, with one piece in it. */
    let buyers: ReturnType<typeof browser>[]

    /** So many at a time: a crowd that only gets ready is not what is tested here. */
    async function inTurn<Result>(size: number, work: (buyer: (typeof buyers)[number]) => Promise<Result>) {
      const results: Result[] = []
      for (let at = 0; at < buyers.length; at += size) {
        results.push(...(await Promise.all(buyers.slice(at, at + size).map(work))))
      }
      return results
    }

    /**
     * All of them ask at the same moment. Sent at once they would not always meet, so somebody holds the stock line until every
     * connection for saves is taken by one who waits for it.
     */
    async function atOnce(what: string, asks: (() => PromiseLike<Answer>)[]): Promise<Answer[]> {
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(
          'SELECT 1 FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = $1) FOR UPDATE',
          [code],
        )
        const from = performance.now()
        const answers = Promise.all(asks.map((ask) => ask()))
        const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        const all = Math.min(asks.length, 10)
        await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000, interval: 10 }).toBe(all)
        const met = performance.now()
        await other.query('COMMIT')
        const answered = await answers
        const [toMeet, toAnswer] = [met - from, performance.now() - met].map(Math.round)
        console.log(
          `${what}: ${asks.length} at once met after ${toMeet} ms, and all were answered ${toAnswer} ms later`,
        )
        return answered
      } finally {
        other.release(true)
      }
    }

    /** How many heard what, by status. */
    const byStatus = (answers: Answer[]) => {
      const heard: Record<number, number> = {}
      for (const { statusCode } of answers) heard[statusCode] = (heard[statusCode] ?? 0) + 1
      return heard
    }

    const expectAllSold = async () => {
      const line = `SELECT pieces, promised, pieces - promised AS free,
        (SELECT count(*)::int FROM order_line WHERE order_line.variant_id = variant.id) AS orders,
        (SELECT count(*)::int FROM promised_pieces AS held JOIN "order" ON "order".id = holder
          WHERE held.variant_id = variant.id AND held.pieces = 1 AND until IS NULL) AS held
      FROM stock JOIN variant ON variant.id = variant_id WHERE code = $1`
      expect((await pool.query(line, [code])).rows).toEqual([
        { pieces: PIECES, promised: PIECES, free: 0, orders: PIECES, held: PIECES },
      ])
      // The number of each stock line is what its rows add up to: no piece is promised twice.
      await expectSums(pool)
    }

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: url })
      await withoutItsCheck(pool)
    })
    beforeEach(async () => {
      coats += 1
      code = `COAT-${coats}-M`
      const colours = [
        { texts: { en: { name: 'Navy' } }, variants: [{ size: 'M', code, prices: inEachCurrency(5900) }] },
      ]
      await fillIn(app, plainProduct(`Coat ${coats}`, { colours }), PIECES)
      buyers = Array.from({ length: BUYERS }, () => browser(app))
      const filled = await inTurn(5, (buyer) => buyer.add(code, 1, HERE))
      expect(byStatus(filled)).toEqual({ 200: BUYERS })
    })
    afterAll(() => app.close())

    it('when all 50 open the checkout at once, and those who may buy', async () => {
      const opened = await atOnce(
        'Checkouts',
        buyers.map((buyer) => () => buyer.checkout(HERE)),
      )
      expect(byStatus(opened)).toEqual({ 200: PIECES, 409: BUYERS - PIECES })
      for (const late of opened.filter((one) => one.statusCode === 409)) expect(late.json()).toMatchObject(NOT_ENOUGH)

      const may = opened.flatMap((one, at) => (one.statusCode === 200 ? [{ at, ...one.json<Opened>() }] : []))
      const bought = await atOnce(
        'Purchases',
        may.map((one) => () => press(app, buyers[one.at]!, purchaseOf(one))),
      )
      expect(byStatus(bought)).toEqual({ 200: PIECES })
      expect(new Set(bought.map((one) => one.json<{ number: string }>().number)).size).toBe(PIECES)
      await expectAllSold()
    })

    it('when the promises of all 50 ran out, and all of them press with key and mark in hand', async () => {
      // Five at a time: only so many can hold a piece. Then their time is over, and the job frees it for the next five.
      const opened: Opened[] = []
      for (let at = 0; at < BUYERS; at += PIECES) {
        const five = await Promise.all(buyers.slice(at, at + PIECES).map((buyer) => buyer.opened(HERE)))
        const [keys, over] = [five.map(({ key }) => key), new Date(Date.now() - 1_000)]
        await pool.query('UPDATE bag SET checkout_ends = $2 WHERE id = ANY($1)', [keys, over])
        await pool.query('UPDATE promised_pieces SET until = $2 WHERE holder = ANY($1)', [keys, over])
        await app.get(StockService, { strict: false }).freeWhatRanOut(new Date())
        opened.push(...five)
      }
      expect(new Set(opened.map(({ key }) => key)).size).toBe(BUYERS)
      expect(
        (await pool.query('SELECT 1 FROM promised_pieces WHERE holder = ANY($1)', [opened.map(({ key }) => key)]))
          .rowCount,
      ).toBe(0)

      const pressed = await atOnce(
        'Late purchases',
        opened.map((one, at) => () => press(app, buyers[at]!, purchaseOf(one))),
      )
      expect(byStatus(pressed)).toEqual({ 200: PIECES, 409: BUYERS - PIECES })
      for (const late of pressed.filter((one) => one.statusCode === 409)) expect(late.json()).toMatchObject(NOT_ENOUGH)
      await expectAllSold()
    })
  },
)
