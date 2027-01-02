import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { COUNTRIES, type Country } from '../src/countries.js'
import { fillIn } from '../src/fill-in.js'
import type { HomeNumbers, HomeTasks } from '../src/home/answers.js'
import { HomeService } from '../src/home/home.service.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { madeOrder } from './support/made-orders.js'
import { giveRule } from './support/purchase.js'
import { staff } from './support/staff.js'

const tnd = (amount: number) => ({ amount, currency: 'TND' })
const NOTHING = { orders: 0, average: null, pieces: 0 }

describe('Home of the admin', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const tasks = async () => (await app.inject('/api/admin/ziwi/home/tasks')).json<HomeTasks>()
  /** As if somebody opened Home at this moment. */
  const numbersAt = (moment: string, country: Country = 'tn') =>
    app.get(HomeService, { strict: false }).numbers(country, new Date(moment))

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['S', 'M'].map((size) => ({ size, code: `COAT-${size}`, prices: inEachCurrency(5900) }))
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 50)
  })
  beforeEach(async () => {
    await pool.query('TRUNCATE "order" CASCADE')
  })
  afterAll(() => app.close())

  describe('says what there is to do:', () => {
    it('as many orders to confirm, and variants that are low, as their own pages say', async () => {
      await madeOrder(pool)
      await madeOrder(pool, { isPaid: true })
      await madeOrder(pool, { isCancelled: true })
      const confirmed = await madeOrder(pool)
      await staff(app).does('confirm', confirmed)
      expect(await tasks()).toMatchObject({ toConfirm: 2, lowStock: 0 })

      await pool.query(
        `UPDATE stock SET low_level = 51 WHERE variant_id = (SELECT id FROM variant WHERE code = 'COAT-S')`,
      )
      try {
        const answer = await app.inject('/api/admin/ziwi/home/tasks')
        expect(answer.headers['cache-control']).toBe('no-store')
        const { toConfirm, lowStock } = answer.json<HomeTasks>()
        expect(toConfirm).toBe((await staff(app).list('?tab=to-confirm')).total)
        expect(lowStock).toBe((await app.inject('/api/admin/ziwi/low-stock')).json<{ total: number }>().total)
        expect(lowStock).toBe(1)
      } finally {
        await pool.query('UPDATE stock SET low_level = 2')
      }
    })

    it('the countries for which nobody has said what a delivery and a return cost', async () => {
      expect((await tasks()).withoutRule).toEqual(['fr', 'gb'])
      await giveRule(pool, 'fr')
      // France has no way to pay yet. That is no work for staff, so it is not on the list any more.
      expect((await tasks()).withoutRule).toEqual(['gb'])
      await pool.query(`DELETE FROM country_rule WHERE country = 'fr'`)
    })

    describe('the orders whose buyer did not get an e-mail,', () => {
      const HOUR = 60 * 60_000
      const ago = (hours: number) => new Date(Date.now() - hours * HOUR)
      const purchaseMail = (id: string, event: string, hours: number) =>
        pool.query('INSERT INTO order_history (order_id, event, moment) VALUES ($1, $2, $3)', [id, event, ago(hours)])
      const set = (id: string, column: string, hours: number) =>
        pool.query(`UPDATE "order" SET ${column} = $2 WHERE id = $1`, [id, ago(hours)])
      /** A note of so many hours ago. With `givenUp` it was for the customer, and its e-mail was given up then. */
      async function note(id: string, hours: number, became?: { given_up_at: number } | { sent_at: number }) {
        const { rows } = await pool.query<{ id: string }>(
          `INSERT INTO order_note (order_id, key, text, written_at) VALUES ($1, gen_random_uuid(), 'x', $2) RETURNING id`,
          [id, ago(hours)],
        )
        if (!became) return
        const [[column, then]] = Object.entries(became) as [[string, number]]
        await pool.query(
          `INSERT INTO order_note_email (note_id, subject, html, text, ${column}) VALUES ($1, 'x', 'x', 'x', $2)`,
          [rows[0]!.id, ago(then)],
        )
      }

      it.each<[string, boolean, (id: string) => Promise<unknown>]>([
        ['nothing was given up', false, (id) => purchaseMail(id, 'mail-sent', 5)],
        ['that of the purchase was given up', true, (id) => purchaseMail(id, 'mail-given-up', 5)],
        [
          'and the order was cancelled: nobody waits for that e-mail any more',
          false,
          async (id) => {
            await purchaseMail(id, 'mail-given-up', 5)
            await set(id, 'cancelled_at', 6)
          },
        ],
        [
          'and somebody has called since',
          false,
          async (id) => {
            await purchaseMail(id, 'mail-given-up', 5)
            await set(id, 'confirmed_at', 4)
          },
        ],
        [
          'and the call was before: the buyer still has nothing in writing',
          true,
          async (id) => {
            await purchaseMail(id, 'mail-given-up', 5)
            await set(id, 'confirmed_at', 6)
          },
        ],
        [
          'and staff have written a note since: they took care of it',
          false,
          async (id) => {
            await purchaseMail(id, 'mail-given-up', 5)
            await note(id, 4)
          },
        ],
        ['that of a note was given up', true, (id) => note(id, 5, { given_up_at: 4 })],
        [
          'and the order was cancelled: the note may be about that',
          true,
          async (id) => {
            await set(id, 'cancelled_at', 6)
            await note(id, 5, { given_up_at: 4 })
          },
        ],
        [
          'and another note went out since',
          false,
          async (id) => {
            await note(id, 5, { given_up_at: 4 })
            await note(id, 3, { sent_at: 2 })
          },
        ],
        [
          'and the note after it was given up too',
          true,
          async (id) => {
            await note(id, 5, { given_up_at: 4 })
            await note(id, 3, { given_up_at: 2 })
          },
        ],
        [
          'and a note was written while it was still tried: nobody knew yet',
          true,
          async (id) => {
            await note(id, 5, { given_up_at: 2 })
            await note(id, 4)
          },
        ],
        ['a note went out', false, (id) => note(id, 5, { sent_at: 4 })],
      ])('%s: %s', async (_, isOnIt, happens) => {
        const id = await madeOrder(pool, { at: ago(9) })
        await madeOrder(pool)
        await happens(id)
        expect((await tasks()).mailGivenUp).toBe(isOnIt ? 1 : 0)
        // The list of orders shows those that Home counts.
        const { total, counts, orders } = await staff(app).list('?mail=given-up')
        expect([total, counts.all, orders.map((order) => order.id)]).toEqual(isOnIt ? [1, 1, [id]] : [0, 0, []])
      })

      it('and no other word finds them', async () => {
        const answer = await staff(app).ask('?mail=sent')
        expect(answer.json()).toMatchObject({ fields: [{ field: 'mail', code: 'unknown' }] })
      })
    })
  })

  describe('says how one country sells:', () => {
    it('today and the 29 days before it, beside the 30 before, by the midnights of that country', async () => {
      // Tunis is an hour ahead of UTC the whole year.
      const at = (moment: string, price: number) => madeOrder(pool, { at: new Date(moment), lines: [[1, price]] })
      await at('2026-12-31T09:59:00Z', 1)
      await at('2026-12-01T23:00:00Z', 10)
      // One moment before that midnight in Tunis. It belongs to neither: a month ago this time of the day had not come yet.
      await at('2026-12-01T22:59:59.999Z', 100)
      await at('2026-12-01T10:00:00Z', 1000)
      await at('2026-11-01T23:00:00Z', 10_000)
      await at('2026-11-01T22:59:59.999Z', 100_000)
      expect(await numbersAt('2026-12-31T10:00:00Z')).toEqual({
        country: 'tn',
        timeZone: 'Africa/Tunis',
        now: { from: '2026-12-02', to: '2026-12-31', orders: 2, sales: tnd(11), average: tnd(6), pieces: 2 },
        before: { from: '2026-11-02', to: '2026-12-01', orders: 2, sales: tnd(11_000), average: tnd(5500), pieces: 2 },
      })
    })

    it('also where a night has another length: Paris went to summer time on 29 March', async () => {
      const at = (moment: string) => madeOrder(pool, { country: 'fr', at: new Date(moment) })
      // In Paris it is 00:30 on 31 March. The first day began at 23:00 UTC, in winter time.
      await at('2026-03-01T23:00:00Z')
      await at('2026-03-01T22:59:00Z')
      // The same time of the day, 30 days before: 23:30 UTC in winter time.
      await at('2026-02-28T23:30:00Z')
      await at('2026-02-28T23:31:00Z')
      expect(await numbersAt('2026-03-30T22:30:00Z', 'fr')).toMatchObject({
        timeZone: 'Europe/Paris',
        now: { from: '2026-03-02', to: '2026-03-31', orders: 1 },
        before: { from: '2026-01-31', to: '2026-03-01', orders: 1 },
      })
    })

    it('in London by the midnight of London: in summer half past eleven in UTC is the next day there', async () => {
      const at = (moment: string) => madeOrder(pool, { country: 'gb', at: new Date(moment) })
      // 00:30 on 2 July, the first of the 30 days. In UTC it is still the day before.
      await at('2026-07-01T23:30:00Z')
      // 23:30 on 1 July. In Paris it is the first of the 30 days already.
      await at('2026-07-01T22:30:00Z')
      expect(await numbersAt('2026-07-31T10:00:00Z', 'gb')).toMatchObject({
        now: { from: '2026-07-02', to: '2026-07-31', orders: 1 },
        before: { orders: 0 },
      })
    })

    it('an order counts with its delivery and less its discount, paid or not. A cancelled one counts nowhere', async () => {
      const made = [
        await madeOrder(pool, {
          lines: [
            [2, 5000, 500],
            [3, 100],
          ],
          delivery: 7000,
          isPaid: true,
        }),
        await madeOrder(pool, { lines: [[1, 2001]], delivery: 7000 }),
      ]
      await madeOrder(pool, { lines: [[9, 9999]], isCancelled: true })
      const answer = await app.inject('/api/admin/ziwi/home/numbers?country=tn')
      expect(answer.headers['cache-control']).toBe('no-store')
      const { now, before } = answer.json<HomeNumbers>()
      expect(now).toMatchObject({ orders: 2, sales: tnd(25_801), average: tnd(12_901), pieces: 6 })
      expect(before).toMatchObject({ ...NOTHING, sales: tnd(0) })
      // The database adds up what the page of each order says.
      const totals = await Promise.all(made.map(async (id) => (await staff(app).one(id)).costs.total.amount))
      expect(totals.reduce((sum, total) => sum + total, 0)).toBe(now.sales.amount)
    })

    it('and no other: each has its own numbers, in its currency', async () => {
      const countries = Object.keys(COUNTRIES) as Country[]
      for (const [at, country] of countries.entries()) {
        const { currency } = COUNTRIES[country]
        await madeOrder(pool, { country, lines: [[1, 10 ** at]] })
        await madeOrder(pool, { country, currency: 'XXX', lines: [[1, 5]] })
        await madeOrder(pool, { country: countries[(at + 1) % countries.length]!, currency, lines: [[1, 7]] })
      }
      for (const [at, country] of countries.entries()) {
        const { now } = (await app.inject(`/api/admin/ziwi/home/numbers?country=${country}`)).json<HomeNumbers>()
        const money = { amount: 10 ** at, currency: COUNTRIES[country].currency }
        expect(now).toMatchObject({ orders: 1, sales: money, average: money })
      }
    })

    it('sums may be larger than any price', async () => {
      for (let at = 0; at < 2; at += 1) await madeOrder(pool, { lines: [[30, 2 ** 31 - 1]] })
      const { now } = (await app.inject('/api/admin/ziwi/home/numbers?country=tn')).json<HomeNumbers>()
      expect(now.sales).toEqual(tnd(60 * (2 ** 31 - 1)))
    })

    it('is refused without a country that we sell in', async () => {
      for (const [query, code] of [
        ['', 'missing'],
        ['?country=de', 'unknown'],
      ]) {
        const answer = await app.inject(`/api/admin/ziwi/home/numbers${query}`)
        expect(answer.json()).toMatchObject({ status: 400, fields: [{ field: 'country', code }] })
      }
    })
  })
})
