import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { COUNTRIES } from '../../src/countries.js'
import { fillIn } from '../../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { buy } from '../support/purchase.js'

describe('a changed product does not change an old order', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['S', 'M'].map((size) => ({ size, code: `COAT-${size}`, prices: inEachCurrency(5900) }))
    const colours = [{ texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } }, variants }]
    await fillIn(app, plainProduct('Coat', { texts: { en: { name: 'Coat' }, fr: { name: 'Manteau' } }, colours }), 5)
    await pool.query(
      `INSERT INTO size_text (size_id, language, name) SELECT id, 'fr', 'Moyen' FROM size WHERE name = 'M'`,
    )
  })
  afterAll(() => app.close())

  it('it keeps names, prices, tax rate and currency, for the buyer and in the table', async () => {
    const price = inEachCurrency(5900).TND
    const { order, press } = await buy(
      app,
      [
        ['COAT-M', 2],
        ['COAT-S', 1],
      ],
      { language: 'fr' },
    )
    expect(order).toEqual({
      number: expect.any(String) as string,
      lines: [
        { name: 'Manteau', colour: 'Marine', size: 'Moyen', pieces: 2, price: { amount: price, currency: 'TND' } },
        { name: 'Manteau', colour: 'Marine', size: 'S', pieces: 1, price: { amount: price, currency: 'TND' } },
      ],
      total: { amount: 3 * price, currency: 'TND' },
    })
    const kept = async () =>
      (
        await pool.query<object>(`SELECT country, language, currency, name, colour, size, staff_name, staff_colour, staff_size,
          pieces, price, discount::int, tax_rate, tax::int, state, amount::int
          FROM "order" JOIN order_line ON order_line.order_id = "order".id JOIN payment USING (order_id, currency)
          ORDER BY place`)
      ).rows
    const before = await kept()
    const both = { country: 'tn', language: 'fr', currency: 'TND', state: 'waiting', amount: 3 * price }
    const names = { name: 'Manteau', colour: 'Marine', staff_name: 'Coat', staff_colour: 'Navy' }
    // 19 percent are inside the price: 354000 * 19 / 119 is 56521.008, and half of it 28260.504.
    expect(before).toEqual([
      { ...both, ...names, size: 'Moyen', staff_size: 'M', pieces: 2, price, discount: 0, tax_rate: 19, tax: 56521 },
      { ...both, ...names, size: 'S', staff_size: 'S', pieces: 1, price, discount: 0, tax_rate: 19, tax: 28261 },
    ])

    // Everything that the order was made of is another thing now.
    await pool.query(`UPDATE product_text SET name = 'Another'`)
    await pool.query(`UPDATE colour_text SET name = 'Red'`)
    await pool.query(`UPDATE size_text SET name = 'Autre'`)
    await pool.query(`UPDATE size SET name = name || '-old'`)
    await pool.query(`UPDATE variant SET code = 'X-' || code, for_sale = false`)
    await pool.query('UPDATE product SET is_shown = false')
    await pool.query(
      `INSERT INTO price (variant_id, amount, currency, holds_from) SELECT id, 1, 'TND', $1 FROM variant`,
      [new Date()],
    )
    const country: { taxRate: number } = COUNTRIES.tn
    const { taxRate } = country
    country.taxRate = 7
    try {
      const again = await press()
      expect(again.statusCode, again.body).toBe(200)
      expect(again.json()).toEqual(order)
      expect(await kept()).toEqual(before)
    } finally {
      country.taxRate = taxRate
    }
  })
})
