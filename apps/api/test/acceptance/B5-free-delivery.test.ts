import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { COUNTRIES } from '../../src/countries.js'
import { fillIn } from '../../src/fill-in.js'
import { plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { buy, payingIn } from '../support/purchase.js'

/** What staff type in for each country, in its smallest coin: 7.000 dinars, 4.95 euros, 4.50 pounds. */
const TYPED = [
  { country: 'tn', currency: 'TND', price: 7000, from: 150000 },
  { country: 'fr', currency: 'EUR', price: 495, from: 5000 },
  { country: 'gb', currency: 'GBP', price: 450, from: 4500 },
] as const
const pricesOf = (change: number) =>
  Object.fromEntries(TYPED.map(({ currency, from }) => [currency, from + change])) as Record<
    'TND' | 'EUR' | 'GBP',
    number
  >

describe('delivery costs nothing from the amount on, and its price one coin below it', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = [
      { size: 'S', code: 'BELOW', prices: pricesOf(-1) },
      { size: 'M', code: 'EXACTLY', prices: pricesOf(0) },
    ]
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 50)
    const { countries } = (await app.inject('/api/admin/ziwi/countries')).json<{
      countries: { country: string; version: number | null }[]
    }>()
    for (const { country, currency, price, from } of TYPED) {
      const answer = await app.inject({
        method: 'PUT',
        url: `/api/admin/ziwi/countries/${country}`,
        payload: {
          version: countries.find((one) => one.country === country)!.version,
          delivery: { amount: price, currency },
          freeFrom: { amount: from, currency },
          returnDays: 30,
          returnFee: { amount: 0, currency },
        },
      })
      expect(answer.statusCode, answer.body).toBe(200)
    }
  })
  afterAll(() => app.close())

  describe.each(TYPED)('in $country, in $currency', ({ country, currency, price, from }) => {
    it.each([
      { what: 'one coin below the amount', code: 'BELOW', pieces: 1, goods: from - 1, delivery: price },
      { what: 'the amount itself', code: 'EXACTLY', pieces: 1, goods: from, delivery: 0 },
      { what: 'two pieces that reach it together', code: 'BELOW', pieces: 2, goods: 2 * (from - 1), delivery: 0 },
    ])('$what: in the bag, at the checkout, in the order and in its payment', async (one) => {
      const { code, pieces, goods, delivery } = one
      // Cards come with plan 04. The amounts are the same however one pays.
      const { buyer, opened, order } = await payingIn(country, () => buy(app, [[code, pieces]], { country }))
      const costs = {
        subtotal: { amount: goods, currency },
        delivery: { amount: delivery, currency },
        total: { amount: goods + delivery, currency },
      }
      expect(opened.bag).toMatchObject(costs)
      expect(order.total).toEqual(costs.total)
      await buyer.add(code, pieces, { country })
      expect(await buyer.read({ country })).toMatchObject(costs)

      const { rows } = await pool.query(
        `SELECT delivery, delivery_tax, amount::int FROM "order" JOIN payment ON order_id = "order".id WHERE number = $1`,
        [order.number],
      )
      const { taxRate } = COUNTRIES[country]
      const tax = Math.round((delivery * taxRate) / (100 + taxRate))
      expect(rows).toEqual([{ delivery, delivery_tax: tax, amount: goods + delivery }])
    })
  })
})
