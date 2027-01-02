import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import type { ShopProductList } from '../src/modules/catalogue/answers.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { questionsOf } from './support/questions.js'

// What a buyer does with them is the test S9-size-on-card of the shop front.
describe('the sizes on a card', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = async (path: string, country = 'fr', language = 'en') => {
    const answer = await app.inject(`/api/shop/ziwi/${path}?country=${country}&language=${language}`)
    expect(answer.statusCode, answer.body).toBe(200)
    return answer.json<ShopProductList>()
  }
  const cardOf = async (name: string, path = 'products', country?: string) =>
    (await ask(path, country)).products.find((product) => product.name === name)!
  /** Which sizes of the coat can be bought, and which cannot. */
  const soldOut = async () => (await cardOf('Coat')).sizes.map(({ size, soldOut }) => [size, soldOut])

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variant = (code: string, euros = 5900) => ({ size: code.at(-1)!, code, prices: inEachCurrency(euros) })
    const colours = [
      { texts: { en: { name: 'Navy' } }, variants: [variant('NAVY-L', 6400), variant('NAVY-M'), variant('NAVY-S')] },
      { texts: { en: { name: 'Sand' } }, variants: [variant('SAND-S', 100)] },
    ]
    await fillIn(app, plainProduct('Coat', { colours }), 1)
  }, 60_000)
  afterAll(() => app.close())

  it('are those of the colour in its picture, from small to large, each with its code. A price is there where it is another one', async () => {
    const card = await cardOf('Coat')
    expect(card.colours[0]).toMatchObject({ address: 'coat-navy', lowestPrice: { amount: 5900 }, samePrice: false })
    expect(card.sizes).toEqual([
      { size: 'S', code: 'NAVY-S', price: null, soldOut: false },
      { size: 'M', code: 'NAVY-M', price: null, soldOut: false },
      { size: 'L', code: 'NAVY-L', price: { amount: 6400, currency: 'EUR' }, soldOut: false },
    ])
    expect((await cardOf('Coat', 'products', 'tn')).sizes[2]!.price).toEqual({ amount: 6400 * 30, currency: 'TND' })
  })

  it('are the same in what is new, in a category and in a collection', async () => {
    const { sizes } = await cardOf('Coat')
    expect(sizes).toHaveLength(3)
    for (const kind of ['category', 'collection']) {
      await pool.query(
        `WITH made AS (INSERT INTO ${kind} (address, place) VALUES ('coats', 1) RETURNING id),
           named AS (INSERT INTO ${kind}_text (${kind}_id, language, name) SELECT id, 'en', 'Coats' FROM made)
         INSERT INTO product_in_${kind} (product_id, ${kind}_id) SELECT product_id, made.id FROM made, product_text`,
      )
    }
    for (const path of ['new', 'categories/coats', 'collections/coats']) {
      expect((await cardOf('Coat', path)).sizes, path).toEqual(sizes)
    }
  })

  it('have the name of the language, and leave out what is not sold: no price here, or no longer for sale', async () => {
    await pool.query(
      `INSERT INTO size_text (size_id, language, name) SELECT id, 'fr', 'Petit' FROM size WHERE name = 'S'`,
    )
    const names = async (country: string) =>
      (await ask('products', country, 'fr')).products[0]!.sizes.map(({ size }) => size)
    expect(await names('fr')).toEqual(['Petit', 'M', 'L'])
    await pool.query(
      `DELETE FROM price WHERE currency = 'GBP' AND variant_id = (SELECT id FROM variant WHERE code = 'NAVY-M')`,
    )
    expect(await names('gb')).toEqual(['Petit', 'L'])
    await pool.query(`UPDATE variant SET for_sale = false WHERE code = 'NAVY-L'`)
    expect(await names('fr')).toEqual(['Petit', 'M'])
    await pool.query(`UPDATE variant SET for_sale = true WHERE code = 'NAVY-L'`)
  })

  it('are sold out as soon as no piece is free, also one that is only promised to a checkout. How many there are is not said', async () => {
    const all = (of: string) => [
      ['S', false],
      ['M', of === 'M'],
      ['L', false],
    ]
    expect(await soldOut()).toEqual(all(''))
    const buyer = browser(app, '', 'tn')
    await buyer.add('NAVY-M')
    expect(await soldOut()).toEqual(all(''))
    await buyer.opened()
    expect(await soldOut()).toEqual(all('M'))
    await buyer.set('NAVY-M', 0)
    expect(await soldOut()).toEqual(all(''))
  })

  it('cost the database no question for each card', async () => {
    const list = () => questionsOf(() => ask('products'))
    // The first one also opens a connection.
    await list()
    const withOne = await list()
    for (const name of ['Cap', 'Scarf', 'Shirt', 'Tunic']) await fillIn(app, plainProduct(name))
    expect((await ask('products')).products).toHaveLength(5)
    expect(withOne).toBeGreaterThan(0)
    expect(await list()).toBe(withOne)
  })
})
