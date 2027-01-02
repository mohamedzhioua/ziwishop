import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Database } from '../src/database/database.js'
import { fillIn } from '../src/fill-in.js'
import { PricingService, type NewPrice } from '../src/modules/pricing/pricing.service.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

const january = new Date('2030-01-01T09:00:00Z')
const february = new Date('2030-02-01T09:00:00Z')
const march = new Date('2030-03-01T00:00:00Z')

describe('the price of a variant', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication
  let pricing: PricingService

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    pricing = app.get(PricingService, { strict: false })
  })
  afterAll(() => app.close())

  /** A variant that nobody has given a price yet. */
  async function variant(): Promise<string> {
    const { rows } = await database.pool.query<{ id: string }>(
      `WITH p AS (INSERT INTO product DEFAULT VALUES RETURNING id),
            s AS (INSERT INTO size (name, place) VALUES (gen_random_uuid()::text, 1) RETURNING id),
            c AS (INSERT INTO colour (product_id, address) SELECT id, gen_random_uuid()::text FROM p RETURNING id)
       INSERT INTO variant (colour_id, size_id, code) SELECT c.id, s.id, gen_random_uuid()::text FROM c, s RETURNING id`,
    )
    return rows[0]!.id
  }
  /** In euros, when nothing else is said. */
  const set = (now: Date, ...prices: (Omit<NewPrice, 'currency'> & { currency?: string })[]) =>
    app.get(Database).client.transaction((tx) =>
      pricing.setPrices(
        prices.map((price) => ({ currency: 'EUR', ...price })),
        now,
        tx,
      ),
    )
  const at = async (moment: Date, id: string) => (await pricing.pricesAt('EUR', moment, [id])).get(id)?.amount

  it('is the row with the latest start that has begun, and the old row stays', async () => {
    const id = await variant()
    await set(january, { variantId: id, amount: 5900 })
    await set(january, { variantId: id, amount: 6900, holdsFrom: march })

    expect(await at(new Date(january.getTime() - 1), id)).toBeUndefined()
    expect(await at(january, id)).toBe(5900)
    expect(await at(new Date(march.getTime() - 1), id)).toBe(5900)
    expect(await at(march, id)).toBe(6900)
    const { rows } = await database.pool.query('SELECT amount FROM price WHERE variant_id = $1 ORDER BY id', [id])
    expect(rows).toEqual([{ amount: 5900 }, { amount: 6900 }])
  })

  it('is the row that starts last, not the row that was written last', async () => {
    const id = await variant()
    await set(january, { variantId: id, amount: 6900, holdsFrom: march })
    await set(january, { variantId: id, amount: 6500, holdsFrom: february })

    expect(await at(february, id)).toBe(6500)
    expect(await at(march, id)).toBe(6900)
  })

  it('is the row written last when two have the same start', async () => {
    const id = await variant()
    await set(january, { variantId: id, amount: 6900, holdsFrom: march })
    await set(february, { variantId: id, amount: 6500, holdsFrom: march })

    expect(await at(march, id)).toBe(6500)
  })

  it('is found for each variant by itself', async () => {
    const [one, two, none] = [await variant(), await variant(), await variant()]
    await set(january, { variantId: one, amount: 100 }, { variantId: two, amount: 200 })
    await set(february, { variantId: one, amount: 150 })

    const prices = await pricing.pricesAt('EUR', march, [one, two, none])
    expect(prices).toEqual(
      new Map([
        [one, { amount: 150, currency: 'EUR' }],
        [two, { amount: 200, currency: 'EUR' }],
      ]),
    )
  })

  it('is found in each currency by itself, whatever starts or changes in another one', async () => {
    const [one, two, none] = [await variant(), await variant(), await variant()]
    await set(january, { variantId: one, amount: 5900 }, { variantId: one, amount: 199_000, currency: 'TND' })
    await set(february, { variantId: one, amount: 6500 }, { variantId: two, amount: 4900, currency: 'GBP' })

    const inEach = (moment: Date) => pricing.pricesInEachCurrency(moment, [one, two, none])
    expect(await inEach(january)).toEqual(new Map([[one, { TND: 199_000, EUR: 5900 }]]))
    expect(await inEach(march)).toEqual(
      new Map([
        [one, { TND: 199_000, EUR: 6500 }],
        [two, { GBP: 4900 }],
      ]),
    )
    // The shop of a country asks for one of them.
    expect(await pricing.pricesAt('EUR', march, [one, two])).toEqual(
      new Map([[one, { amount: 6500, currency: 'EUR' }]]),
    )
  })

  it.each([
    { what: 'another currency', price: { amount: 100, currency: 'USD' }, why: /in TND, EUR, GBP, not 100 USD/ },
    { what: 'a part of a coin', price: { amount: 19.99, currency: 'EUR' }, why: /whole number/ },
    { what: 'a price of 0', price: { amount: 0, currency: 'EUR' }, why: /at least 1, .* not 0 EUR/ },
    { what: 'an amount below zero', price: { amount: -1, currency: 'EUR' }, why: /whole number/ },
    { what: 'a start in the past', price: { amount: 100, currency: 'EUR', holdsFrom: january }, why: /future/ },
    { what: 'a start at this moment', price: { amount: 100, currency: 'EUR', holdsFrom: february }, why: /future/ },
  ])('refuses $what', async ({ price, why }) => {
    const variantId = await variant()
    const refused = app
      .get(Database)
      .client.transaction((tx) => pricing.setPrices([{ variantId, ...price }], february, tx))

    await expect(refused).rejects.toThrow(why)
    expect(await at(march, variantId)).toBeUndefined()
  })
})

// On a database of its own: these questions ask for the prices of today, and the tests above leave prices from 2030 on.
describe('a price that has not begun', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
  })
  afterAll(() => app.close())

  it('keeps its variant, colour or product out of the shop', async () => {
    const texts = (name: string) => ({ en: { name } })
    const colour = (name: string, ...sizes: string[]) => ({
      texts: texts(name),
      variants: sizes.map((size) => ({ size, code: `SHIRT-${name}-${size}`, prices: inEachCurrency(3000) })),
    })
    await fillIn(app, plainProduct('Shirt', { colours: [colour('Red', 'S', 'M'), colour('Blue', 'S')] }))
    await fillIn(app, plainProduct('Hidden'))
    // Nothing deletes a price in the shop. Here it stands for one that has not begun.
    const later = `UPDATE price SET holds_from = now() + interval '1 day' FROM variant v WHERE variant_id = v.id AND v.code = ANY($1)`
    await database.pool.query(later, [['SHIRT-RED-M', 'SHIRT-BLUE-S', 'HIDDEN-NAVY-M']])

    const red = await app.inject('/api/shop/ziwi/products/shirt-red?country=fr&language=en')
    expect(red.json()).toMatchObject({ colour: { variants: [{ size: 'S' }] }, otherColours: [] })
    expect(red.json<{ colour: { variants: unknown[] } }>().colour.variants).toHaveLength(1)
    expect((await app.inject('/api/shop/ziwi/products/shirt-blue?country=fr&language=en')).statusCode).toBe(404)

    const list = (await app.inject('/api/shop/ziwi/products?country=fr&language=en')).json<{
      total: number
      products: unknown[]
    }>()
    expect(list).toMatchObject({ total: 1, products: [{ name: 'Shirt', colours: [{ address: 'shirt-red' }] }] })
    const admin = (await app.inject('/api/admin/ziwi/products')).json<{ products: { colours: unknown[] }[] }>()
    const none = ['TND', 'EUR', 'GBP'].map((currency) => ({ currency, amount: null }))
    expect(admin.products[0]).toMatchObject({ colours: [{ variants: [{ code: 'HIDDEN-NAVY-M', prices: none }] }] })
  })
})
