import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface List {
  total: number
  products: { name: string; label: string | null }[]
}

// What a buyer sees of it is the test S8-product-card of the shop front. That a list is cut into full pages by country stands
// in shop-products.test.ts: New is cut by the same question.
describe('what is new, and the label of a card', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = (path: string) => app.inject(`/api/shop/ziwi/${path}`)
  const list = async (path: string, country = 'fr') => {
    const answer = await ask(`${path}?country=${country}&language=en`)
    expect(answer.statusCode).toBe(200)
    return answer.json<List>()
  }
  const names = ({ products }: List) => products.map(({ name }) => name)
  const labels = async (country?: string) =>
    Object.fromEntries((await list('products', country)).products.map(({ name, label }) => [name, label]))
  const idOf = async (name: string) => {
    const { rows } = await pool.query<{ id: string }>('SELECT product_id AS id FROM product_text WHERE name = $1', [
      name,
    ])
    return rows[0]!.id
  }
  const firstShown = async (name: string, ago: string) =>
    pool.query('UPDATE product SET first_shown_at = now() - $2::interval WHERE id = $1', [await idOf(name), ago])
  const change = async (name: string, action: 'show' | 'hide') => {
    const path = `/api/admin/ziwi/products/${await idOf(name)}`
    const { version } = (await app.inject(path)).json<{ version: number }>()
    const answer = await app.inject({ method: 'PUT', url: `${path}/${action}`, payload: { version } })
    expect(answer.statusCode).toBe(200)
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    // Not in the order in which they were first shown.
    await fillIn(app, plainProduct('Cap'), 5)
    await fillIn(app, plainProduct('Coat'), 5)
    await fillIn(app, plainProduct('Shirt'), 5)
    await fillIn(app, plainProduct('Scarf'))
    await firstShown('Shirt', '30 days 1 minute')
    await firstShown('Cap', '29 days 23 hours 59 minutes')
    await firstShown('Scarf', '10 days')
    await firstShown('Coat', '1 day')
  }, 30_000)
  afterAll(() => app.close())

  it('lists what was first shown in the last 30 days, the newest first, in pages', async () => {
    expect(await list('new')).toMatchObject({ page: 1, size: 24, total: 3 })
    expect(names(await list('new'))).toEqual(['Coat', 'Scarf', 'Cap'])
    expect((await ask('new?country=fr&language=en&page=2&size=2')).json()).toMatchObject({
      page: 2,
      size: 2,
      total: 3,
      products: [{ name: 'Cap' }],
    })
    expect(names(await list('products'))).toEqual(['Coat', 'Scarf', 'Cap', 'Shirt'])
  })

  it('gives each product one label at most: "sold-out" goes before "new", and after 30 days there is none', async () => {
    expect(await labels()).toEqual({ Coat: 'new', Scarf: 'sold-out', Cap: 'new', Shirt: null })
    expect((await list('new')).products.map(({ label }) => label)).toEqual(['new', 'sold-out', 'new'])
  })

  it('a product that is hidden is not new, and shown again it is as new as it was', async () => {
    for (const name of ['Coat', 'Shirt']) await change(name, 'hide')
    expect(names(await list('new'))).toEqual(['Scarf', 'Cap'])

    for (const name of ['Coat', 'Shirt']) await change(name, 'show')
    expect(names(await list('new'))).toEqual(['Coat', 'Scarf', 'Cap'])
    expect(await labels()).toMatchObject({ Coat: 'new', Shirt: null })
  })

  it('is sold out only when no size of any colour can be bought in this country', async () => {
    const colour = (name: string, ...sizes: string[]) => ({
      texts: { en: { name } },
      variants: sizes.map((size) => ({ size, code: `DRESS-${name}-${size}`, prices: inEachCurrency(5900) })),
    })
    await fillIn(app, plainProduct('Dress', { colours: [colour('Navy', 'M'), colour('Sand', 'S', 'M')] }))
    const setPieces = (code: string, pieces: number) =>
      pool.query('UPDATE stock SET pieces = $2 WHERE variant_id = (SELECT id FROM variant WHERE code = $1)', [
        code,
        pieces,
      ])
    const dress = async () => [(await labels('fr')).Dress, (await labels('gb')).Dress]
    expect(await dress()).toEqual(['sold-out', 'sold-out'])

    // The last piece is of the second colour, in a size that the United Kingdom does not sell.
    await setPieces('DRESS-SAND-S', 1)
    expect(await dress()).toEqual(['new', 'new'])
    await pool.query(
      `DELETE FROM price WHERE currency = 'GBP' AND variant_id = (SELECT id FROM variant WHERE code = 'DRESS-SAND-S')`,
    )
    expect(await dress()).toEqual(['new', 'sold-out'])

    // Pieces of a size that is no longer sold help nobody.
    await pool.query(`UPDATE variant SET for_sale = false WHERE code = 'DRESS-SAND-S'`)
    expect(await dress()).toEqual(['sold-out', 'sold-out'])
  })

  it('says at /api/shop/ziwi/addresses how many pages of New each country has, and an empty New answers with none', async () => {
    const pages = async () => (await ask('addresses')).json<{ newPages: object[] }>().newPages
    // A second page in the two countries that have a price for these.
    await pool.query(
      `WITH p AS (INSERT INTO product (is_shown, first_shown_at) SELECT true, now() FROM generate_series(1, 24) RETURNING id),
            c AS (INSERT INTO colour (product_id, address) SELECT id, 'belt-' || id FROM p RETURNING id),
            icp AS (INSERT INTO picture (colour_id, place, width, height) SELECT id, 1, 800, 1000 FROM c),
            v AS (INSERT INTO variant (colour_id, size_id, code)
              SELECT c.id, size.id, c.id FROM c, size WHERE size.name = 'M' RETURNING id)
       INSERT INTO price (variant_id, currency, amount, holds_from)
         SELECT id, currency, 5900, now() - interval '1 day' FROM v, unnest(ARRAY['TND', 'EUR']) currency`,
    )
    expect(await pages()).toEqual([
      { country: 'tn', pages: 2 },
      { country: 'fr', pages: 2 },
      { country: 'gb', pages: 1 },
    ])

    await pool.query(`UPDATE product SET first_shown_at = now() - interval '31 days'
      WHERE id IN (SELECT product_id FROM product_text)`)
    expect(await pages()).toEqual([
      { country: 'tn', pages: 1 },
      { country: 'fr', pages: 1 },
    ])
    expect(await list('new', 'gb')).toMatchObject({ total: 0, products: [] })
  })

  it('names each wrong parameter', async () => {
    const answer = await ask('new?country=de&page=0')

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({
      fields: [
        { field: 'country', code: 'unknown' },
        { field: 'language', code: 'missing' },
        { field: 'page', code: 'too-small' },
      ],
    })
  })
})
