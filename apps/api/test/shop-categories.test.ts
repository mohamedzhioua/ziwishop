import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES } from '../src/languages.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Category {
  id: string
  address: string
}

// That a list is cut into full pages stands in shop-products.test.ts, and what is in which category in D4-categories.
describe('a category in the shop', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  const ask = (path: string) => app.inject(`/api/shop/ziwi/categories/${path}`)
  const open = async (address: string, country = 'fr', language = 'en') => {
    const answer = await ask(`${address}?country=${country}&language=${language}`)
    expect(answer.statusCode).toBe(200)
    return answer.json<{ total: number; below: { name: string }[]; inMainLanguage: string[] }>()
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    const make = async (names: { en: string; fr?: string }, above?: Category) => {
      const texts = LANGUAGES.map((language) => ({ language, name: { ar: null, ...names }[language] ?? null }))
      const payload = { parentId: above?.id ?? null, texts }
      return (await app.inject({ method: 'POST', url: '/api/admin/ziwi/categories', payload })).json<Category>()
    }
    const women = await make({ en: 'Women', fr: 'Femme' })
    const dresses = await make({ en: 'Dresses', fr: 'Robes' }, women)
    const summer = await make({ en: 'Summer dresses' }, dresses)
    const winter = await make({ en: 'Winter dresses', fr: 'Robes d’hiver' }, dresses)
    await make({ en: 'Party dresses' }, dresses)
    const shirts = await make({ en: 'Shirts' }, women)

    for (const [name, category] of [
      ['Kaftan', summer],
      ['Tunic', summer],
      ['Wool dress', winter],
      ['Shirt', shirts],
    ] as const) {
      await fillIn(app, plainProduct(name))
      await database.pool.query(
        `INSERT INTO product_in_category (product_id, category_id)
           SELECT product_id, $2 FROM product_text WHERE name = $1`,
        [name, category.id],
      )
    }
    // The shirt is hidden. The wool dress has no price in the United Kingdom.
    await database.pool.query(
      `UPDATE product SET is_shown = false WHERE id = (SELECT product_id FROM product_text WHERE name = 'Shirt')`,
    )
    await database.pool.query(
      `DELETE FROM price WHERE currency = 'GBP'
         AND variant_id = (SELECT id FROM variant WHERE code = 'WOOLDRESS-NAVY-M')`,
    )
  }, 30_000) // Six categories and four products, one after the other: on a busy laptop more than the usual 10 seconds.
  afterAll(() => app.close())

  it('answers with its name, those above it from the top down, those right below it, and its products', async () => {
    const answer = await ask('women-dresses?country=fr&language=fr&size=2')

    expect(answer.statusCode).toBe(200)
    const picture = (text: string) => ({
      path: expect.stringMatching(/^\/api\/shop\/ziwi\/pictures\/[0-9a-f-]{36}$/) as string,
      width: 800,
      height: 1000,
      text,
    })
    const size = (code: string) => ({ size: 'M', code, price: null, soldOut: true })
    const card = (address: string) => ({
      address,
      name: 'Navy',
      lowestPrice: { amount: inEachCurrency(5900).EUR, currency: 'EUR' },
      samePrice: true,
    })
    expect(answer.json()).toEqual({
      address: 'women-dresses',
      name: 'Robes',
      above: [{ address: 'women', name: 'Femme' }],
      below: [
        { address: 'women-dresses-summer-dresses', name: 'Summer dresses' },
        { address: 'women-dresses-winter-dresses', name: 'Robes d’hiver' },
      ],
      page: 1,
      size: 2,
      total: 3,
      products: [
        {
          name: 'Wool dress',
          label: 'sold-out',
          picture: picture('Wool dress – Navy'),
          colours: [card('wool-dress-navy')],
          sizes: [size('WOOLDRESS-NAVY-M')],
        },
        {
          name: 'Tunic',
          label: 'sold-out',
          picture: picture('Tunic – Navy'),
          colours: [card('tunic-navy')],
          sizes: [size('TUNIC-NAVY-M')],
        },
      ],
      mainLanguage: 'en',
      inMainLanguage: [
        '/below/0/name',
        '/products/0/name',
        '/products/0/colours/0/name',
        '/products/0/picture/text',
        '/products/1/name',
        '/products/1/colours/0/name',
        '/products/1/picture/text',
      ],
    })
  })

  it('shows a product under the category that staff put it in, and under those above it, but not beside it', async () => {
    const shown = async (address: string) => {
      const answer = await ask(`${address}?country=fr&language=en`)
      return answer.json<{ products: { name: string }[] }>().products.map(({ name }) => name)
    }

    expect(await shown('women-dresses-winter-dresses')).toEqual(['Wool dress'])
    expect(await shown('women-dresses')).toEqual(['Wool dress', 'Tunic', 'Kaftan'])
    expect(await shown('women')).toEqual(['Wool dress', 'Tunic', 'Kaftan'])
    expect(await shown('women-dresses-summer-dresses')).toEqual(['Tunic', 'Kaftan'])
  })

  it('shows of a product the first picture of the first colour that the country sells', async () => {
    // France does not sell the navy one. The first picture of the sand one was moved behind another.
    const colour = (name: string) => ({
      texts: { en: { name } },
      variants: [{ size: 'M', code: `CAPE-${name}`.toUpperCase(), prices: inEachCurrency(5900) }],
    })
    await fillIn(app, plainProduct('Cape', { colours: [colour('Navy'), colour('Sand')] }))
    const { rows } = await database.pool.query<{ id: string; name: string; colour: string }>(
      `SELECT picture.id, colour_text.name, colour.id AS colour FROM picture
         JOIN colour ON colour.id = picture.colour_id JOIN colour_text ON colour_text.colour_id = colour.id
         WHERE colour.address IN ('cape-navy', 'cape-sand') AND colour_text.language = 'en'`,
    )
    const [navy, sand] = ['Navy', 'Sand'].map((name) => rows.find((row) => row.name === name)!)
    const later = await database.pool.query<{ id: string }>(
      `WITH moved AS (UPDATE picture SET place = 5 WHERE id = $1)
         INSERT INTO picture (colour_id, place, width, height) VALUES ($2, 2, 900, 1200) RETURNING id`,
      [sand!.id, sand!.colour],
    )
    await database.pool.query(
      `INSERT INTO picture_text (picture_id, language, text) VALUES ($1, 'en', 'From behind')`,
      [later.rows[0]!.id],
    )
    await database.pool.query(
      `DELETE FROM price WHERE currency = 'EUR' AND variant_id IN (SELECT id FROM variant WHERE colour_id = $1)`,
      [navy!.colour],
    )
    const first = async (country: string) =>
      (await app.inject(`/api/shop/ziwi/products?country=${country}&language=en&size=1`)).json<{ products: object[] }>()
        .products

    expect(await first('tn')).toMatchObject([
      { picture: { path: `/api/shop/ziwi/pictures/${navy!.id}`, text: 'Cape – Navy' } },
    ])
    expect(await first('fr')).toMatchObject([
      {
        picture: {
          path: `/api/shop/ziwi/pictures/${later.rows[0]!.id}`,
          width: 900,
          height: 1200,
          text: 'From behind',
        },
      },
    ])
  })

  it('leaves out a smaller group that has nothing to show in the country', async () => {
    const below = async (address: string, country: string) =>
      (await open(address, country)).below.map(({ name }) => name)

    expect(await below('women', 'fr')).toEqual(['Dresses'])
    expect(await below('women-dresses', 'tn')).toEqual(['Summer dresses', 'Winter dresses'])
    expect(await below('women-dresses', 'gb')).toEqual(['Summer dresses'])
  })

  it('is there without a product too, and then says that it has none', async () => {
    expect(await open('women-shirts')).toMatchObject({ name: 'Shirts', total: 0, products: [], below: [] })
    expect((await open('women-dresses-winter-dresses', 'fr')).total).toBe(1)
    expect((await open('women-dresses-winter-dresses', 'gb')).total).toBe(0)
  })

  it.each(['none', '%00', 'women%2Fdresses'])(
    'answers 404 for %s, an address that no category has',
    async (address) => {
      const answer = await ask(`${address}?country=fr&language=en`)

      expect(answer.statusCode).toBe(404)
      expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    },
  )

  it('names each wrong parameter', async () => {
    const answer = await ask('women?country=de&page=0')

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({
      fields: [
        { field: 'country', code: 'unknown' },
        { field: 'language', code: 'missing' },
        { field: 'page', code: 'too-small' },
      ],
    })
  })

  it('is at /api/shop/ziwi/addresses with the countries where it has something, and with the pages that it has there', async () => {
    const lists = (...countries: string[]) => countries.map((country) => ({ country, pages: 1 }))
    const { categories } = (await app.inject('/api/shop/ziwi/addresses')).json<{ categories: object[] }>()

    expect(categories).toEqual([
      { address: 'women', lists: lists('tn', 'fr', 'gb') },
      { address: 'women-dresses', lists: lists('tn', 'fr', 'gb') },
      { address: 'women-dresses-summer-dresses', lists: lists('tn', 'fr', 'gb') },
      { address: 'women-dresses-winter-dresses', lists: lists('tn', 'fr') },
    ])
  })
})
