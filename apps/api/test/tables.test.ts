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

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'variant_code_key' })
  })

  it('refuse one colour of a product twice in one size', async () => {
    const second = add('variant (colour_id, size_id, code) VALUES ($1, $2, $3)', [navy, small, 'CREW-NAVY-S-2'])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'variant_colour_id_size_id_key' })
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

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'colour_address_key' })
  })

  it('refuse two categories at one address', async () => {
    await add('category (address, place) VALUES ($1, $2)', ['women', 1])
    const second = add('category (address, place) VALUES ($1, $2)', ['women', 2])

    await expect(second).rejects.toMatchObject({ code: '23505', constraint: 'category_address_key' })
  })

  it('refuse a category under one that is not there', async () => {
    const lost = add('category (address, place, parent_id) VALUES ($1, $2, $3)', ['women-dresses', 1, product])

    await expect(lost).rejects.toMatchObject({ code: '23503', constraint: 'category_parent_id_fkey' })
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
})
