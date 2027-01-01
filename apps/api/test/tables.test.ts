import { beforeAll, describe, expect, it } from 'vitest'
import { useDatabase } from './support/database.js'

// What the tables refuse by themselves, whoever writes: docs/architecture/data-model.md, part 7.
describe('the tables', { tags: ['database'] }, () => {
  const { pool } = useDatabase()
  const add = async (statement: string, values: unknown[] = []) =>
    (await pool.query<{ id: string }>(`INSERT INTO ${statement} RETURNING *`, values)).rows[0]!.id

  let product: string
  let navy: string
  let small: string
  let variant: string

  beforeAll(async () => {
    product = await add('product DEFAULT VALUES')
    navy = await add('colour (product_id, address) VALUES ($1, $2)', [product, 'crew-neck-navy'])
    small = await add('size (name, place) VALUES ($1, $2)', ['S', 1])
    variant = await add('variant (colour_id, size_id, code) VALUES ($1, $2, $3)', [navy, small, 'CREW-NAVY-S'])
    await add('product_text (product_id, language, name) VALUES ($1, $2, $3)', [product, 'en', 'Crew-neck'])
    await add('colour_text (colour_id, language, name) VALUES ($1, $2, $3)', [navy, 'en', 'Navy'])
  })

  it('makes each id itself, in the order of time', async () => {
    const later = await add('product DEFAULT VALUES')

    expect(later).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(later > product).toBe(true)
  })

  it('refuse two variants with one code', async () => {
    const medium = await add('size (name, place) VALUES ($1, $2)', ['M', 2])
    const second = add('variant (colour_id, size_id, code) VALUES ($1, $2, $3)', [navy, medium, 'CREW-NAVY-S'])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'variant_shop_id_code_key' })
  })

  it('refuse one colour of a product twice in one size', async () => {
    const second = add('variant (colour_id, size_id, code) VALUES ($1, $2, $3)', [navy, small, 'CREW-NAVY-S-2'])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'variant_shop_id_colour_id_size_id_key' })
  })

  it('refuse two texts of one product in one language', async () => {
    const second = add('product_text (product_id, language, name) VALUES ($1, $2, $3)', [product, 'en', 'Jumper'])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'product_text_pkey' })
  })

  it('refuse two texts of one colour in one language', async () => {
    const second = add('colour_text (colour_id, language, name) VALUES ($1, $2, $3)', [navy, 'en', 'Blue'])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'colour_text_pkey' })
  })

  it('refuse two colours at one address', async () => {
    const second = add('colour (product_id, address) VALUES ($1, $2)', [product, 'crew-neck-navy'])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'colour_shop_id_address_key' })
  })

  it('refuse two categories at one address', async () => {
    await add('category (address, place) VALUES ($1, $2)', ['women', 1])
    const second = add('category (address, place) VALUES ($1, $2)', ['women', 2])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'category_shop_id_address_key' })
  })

  it('refuse two collections at one address, but not a collection at the address of a category', async () => {
    await add('category (address, place) VALUES ($1, $2)', ['gifts', 1])
    await add('collection (address, place) VALUES ($1, $2)', ['gifts', 1])
    const second = add('collection (address, place) VALUES ($1, $2)', ['gifts', 2])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'collection_shop_id_address_key' })
  })

  it('refuse a category under one that is not there', async () => {
    const lost = add('category (address, place, parent_id) VALUES ($1, $2, $3)', ['women-dresses', 1, product])

    await expect(lost).rejects.toMatchObject({ code: '23503', constraint: 'category_shop_id_parent_id_fkey' })
  })

  it.each([0, 101])('refuse a share of %i percent', async (percent) => {
    const fabric = 'fabric (product_id, part, fibre, percent) VALUES ($1, $2, $3, $4)'
    const share = pool.query(`INSERT INTO ${fabric}`, [product, 'main', 'wool', percent])

    await expect(share).rejects.toMatchObject({ code: '23514' })
  })

  it.each([
    { what: 'an amount that is not a whole number', amount: 19.99, currency: 'EUR', code: '22P02' },
    { what: 'a price without an amount', amount: null, currency: 'EUR', code: '23502' },
    { what: 'an amount without a currency', amount: 1999, currency: null, code: '23502' },
    { what: 'an amount with an empty currency', amount: 1999, currency: '', code: '23514' },
  ])('refuse $what', async ({ amount, currency, code }) => {
    const price = add('price (variant_id, amount, currency, holds_from) VALUES ($1, $2, $3, now())', [
      variant,
      amount,
      currency,
    ])

    await expect(price).rejects.toMatchObject({ code })
  })

  describe('of the stock', () => {
    const place = '(SELECT id FROM stock_place)'
    const line = (pieces: number, lowLevel = 2) =>
      add(`stock (variant_id, place_id, pieces, low_level) VALUES ($1, ${place}, $2, $3)`, [variant, pieces, lowLevel])
    const moved = (variantId: string, change: number, reason: string | null) =>
      add(`stock_history (variant_id, place_id, change, pieces_after, reason) VALUES ($1, ${place}, $2, 5, $3)`, [
        variantId,
        change,
        reason,
      ])

    it('refuse fewer than 0 pieces, and a low level below 0', async () => {
      await expect(line(-1)).rejects.toMatchObject({ code: '23514' })
      await expect(line(0, -1)).rejects.toMatchObject({ code: '23514' })
    })

    it('refuse a second line for a variant at a place, and a line for nothing', async () => {
      await line(5)

      await expect(line(5)).rejects.toMatchObject({ code: '23505' })
      const nothing = add(`stock (variant_id, place_id) VALUES ($1, ${place})`, [product])
      await expect(nothing).rejects.toMatchObject({ code: '23503' })
    })

    it.each([
      { what: 'that changes nothing', change: 0, reason: 'counted', code: '23514' },
      { what: 'with a reason that is not on the list', change: 5, reason: 'stolen', code: '23514' },
      { what: 'without a reason', change: 5, reason: null, code: '23502' },
    ])('refuse a line of the history $what', async ({ change, reason, code }) => {
      await expect(moved(variant, change, reason)).rejects.toMatchObject({ code })
    })

    it('refuse a line of the history without its stock line', async () => {
      const size = await add('size (name, place) VALUES ($1, $2)', ['L', 3])
      const large = await add('variant (colour_id, size_id, code) VALUES ($1, $2, $3)', [navy, size, 'CREW-NAVY-L'])

      await expect(moved(large, 5, 'received')).rejects.toMatchObject({ code: '23503' })
    })

    it('refuse to delete a variant, a place or a stock line that something still points to', async () => {
      await moved(variant, 5, 'received')

      for (const table of ['stock', 'stock_place', 'variant']) {
        await expect(pool.query(`DELETE FROM ${table}`)).rejects.toMatchObject({ code: '23503' })
      }
    })
  })

  describe('of the countries', () => {
    const rule = (
      country: string,
      change: { currency?: string; delivery?: number; days?: number; fee?: number } = {},
    ) => {
      const { currency = 'EUR', delivery = 495, days = 30, fee = 0 } = change
      const columns = 'country, currency, delivery, free_from, return_days, return_fee'
      return add(`country_rule (${columns}) VALUES ($1, $2, $3, 5000, $4, $5)`, [
        country,
        currency,
        delivery,
        days,
        fee,
      ])
    }

    it('refuse a second rule for a country, one without a real currency, and a number below what it can be', async () => {
      await rule('fr')

      await expect(rule('fr')).rejects.toMatchObject({ code: '23505', constraint: 'country_rule_shop_id_country_key' })
      for (const wrong of [{ currency: '' }, { delivery: -1 }, { days: 0 }, { fee: -1 }]) {
        await expect(rule('gb', wrong)).rejects.toMatchObject({ code: '23514' })
      }
    })
  })

  describe('of the orders', () => {
    const columns = 'key, fingerprint, number, country, language, currency, needs_call, ordered_at'
    const order = (key: string, number: string, currency = 'TND') =>
      add(`"order" (${columns}) VALUES ($1, 'f', $2, 'tn', 'ar', $3, true, now())`, [key, number, currency])

    it('refuse a second order for one bag, two with one number, and one without a real currency', async () => {
      await order(product, 'K7MP-3XQ9')

      await expect(order(product, 'K7MP-3XQ8')).rejects.toMatchObject({
        code: '23505',
        constraint: 'order_shop_id_key_key',
      })
      await expect(order(navy, 'K7MP-3XQ9')).rejects.toMatchObject({
        code: '23505',
        constraint: 'order_shop_id_number_key',
      })
      await expect(order(navy, 'K7MP-3XQ8', '')).rejects.toMatchObject({ code: '23514' })
    })

    it('refuse a reason of a cancellation, and an event, that is not on the list', async () => {
      const id = await order(small, 'K7MP-3XQ6')
      const cancel = (reason: string) => pool.query('UPDATE "order" SET cancel_reason = $2 WHERE id = $1', [id, reason])
      const happened = (event: string) =>
        pool.query('INSERT INTO order_history (order_id, event, moment) VALUES ($1, $2, now())', [id, event])
      for (const reason of ['not-confirmed', 'buyer-asked', 'no-piece', 'other']) await cancel(reason)
      for (const event of ['ordered', 'mail-sent', 'mail-given-up']) await happened(event)

      await expect(cancel('she moved to Sfax')).rejects.toMatchObject({ code: '23514' })
      await expect(happened('mail-lost')).rejects.toMatchObject({ code: '23514' })
    })

    it('refuse a second address for an order, one without a name, and to delete an order that has one', async () => {
      const id = await order(variant, 'K7MP-3XQ5')
      const address = (name: string | null) =>
        add(
          `order_address (order_id, email, name, address_line1, town) VALUES ($1, 'amal@example.com', $2, '12', 'Exempleville')`,
          [id, name],
        )
      await expect(address(null)).rejects.toMatchObject({ code: '23502' })
      await address('Amal Exemple')
      await expect(address('Amal Exemple')).rejects.toMatchObject({ code: '23505' })
      await expect(pool.query('DELETE FROM "order" WHERE id = $1', [id])).rejects.toMatchObject({ code: '23503' })
      // The address can go, and the order stays.
      await pool.query('DELETE FROM order_address WHERE order_id = $1', [id])
      expect((await pool.query('SELECT 1 FROM "order" WHERE id = $1', [id])).rowCount).toBe(1)
    })

    it('refuse to delete a variant that somebody ordered', async () => {
      const large = await add('size (name, place) VALUES ($1, $2)', ['XXL', 9])
      const sold = await add('variant (colour_id, size_id, code) VALUES ($1, $2, $3)', [navy, large, 'CREW-NAVY-XXL'])
      const id = await order(sold, 'K7MP-3XQ7')
      const names = 'name, colour, size, staff_name, staff_colour, staff_size'
      await pool.query(
        `INSERT INTO order_line (order_id, variant_id, place, ${names}, pieces, price, tax_rate, tax)
         VALUES ($1, $2, 0, 'a', 'b', 'c', 'd', 'e', 'f', 1, 100, 19, 16)`,
        [id, sold],
      )

      const gone = pool.query('DELETE FROM variant WHERE id = $1', [sold])
      await expect(gone).rejects.toMatchObject({ constraint: 'order_line_shop_id_variant_id_fkey' })
    })
  })
})
