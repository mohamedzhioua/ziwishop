import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Collection {
  id: string
  version: number
  address: string
  texts: { language: Language; name: string | null }[]
}
interface Product {
  id: string
  version: number
  texts: { language: Language; name: string | null }[]
  colours: object[]
  categories: string[]
  collections: string[]
}
interface Listed {
  total: number
  products: { name: string }[]
}

/** The names in all three languages, in the order of the answers. What is not given is missing. */
const names = (given: Partial<Record<Language, string>>) =>
  LANGUAGES.map((language) => ({ language, name: given[language] ?? null }))
const ids = (...collections: { id: string }[]) => collections.map(({ id }) => id)
const anId = expect.stringMatching(/^[0-9a-f-]{36}$/) as string

// What holds for every save stands in refusals.test.ts.
describe('the collections', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const all = () => app.inject('/api/admin/ziwi/collections')
  const read = async () => (await all()).json<{ collections: Collection[] }>().collections
  const add = (name: string) =>
    app.inject({ method: 'POST', url: '/api/admin/ziwi/collections', payload: { texts: names({ en: name }) } })
  const save = (collection: Collection, change: object = {}) =>
    app.inject({
      method: 'PUT',
      url: `/api/admin/ziwi/collections/${collection.id}`,
      payload: { ...collection, ...change },
    })
  const sort = (collections: object[]) =>
    app.inject({ method: 'PUT', url: '/api/admin/ziwi/collections', payload: { collections } })

  let linen: Collection
  let gifts: Collection
  let party: Collection

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    for (const name of ['Kaftan', 'Shirt', 'Cap']) await fillIn(app, plainProduct(name))
  }, 30_000)
  beforeEach(async () => {
    await pool.query('TRUNCATE collection, category CASCADE')
    const made = async (name: string) => (await add(name)).json<Collection>()
    linen = await made('Summer linen')
    gifts = await made('Gifts')
    party = await made('Party')
  })
  afterAll(() => app.close())

  it('come in the order in which they were made, each with its names and its address', async () => {
    const answer = await all()

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({ collections: [linen, gifts, party], mainLanguage: 'en' })
    expect(linen).toEqual({ id: anId, version: 1, address: 'summer-linen', texts: names({ en: 'Summer linen' }) })
  })

  it('keep their names in three languages, and an empty one as missing', async () => {
    const texts = names({ ar: 'هدايا', fr: ' Cadeaux ', en: 'Gifts' })
    const first = await save(gifts, { texts: texts.toReversed() })
    expect(first.statusCode).toBe(200)
    expect(first.json()).toEqual({
      ...gifts,
      version: 2,
      texts: names({ ar: 'هدايا', fr: 'Cadeaux', en: 'Gifts' }),
    })

    const second = await save(first.json(), { texts: names({ ar: '  ', fr: 'Cadeaux', en: 'Gifts' }) })
    expect(second.json()).toEqual({ ...gifts, version: 3, texts: names({ fr: 'Cadeaux', en: 'Gifts' }) })
    expect((await read())[1]).toEqual(second.json())
  })

  it('get an address once, from the name in the main language. It stays when the name changes', async () => {
    expect((await add('Gifts')).json()).toMatchObject({ address: 'gifts-2' })
    expect((await add('Gifts')).json()).toMatchObject({ address: 'gifts-3' })
    expect((await add(`${'long '.repeat(20)}name`)).json()).toMatchObject({ address: 'long-'.repeat(12).slice(0, -1) })

    const presents = await save(gifts, { texts: names({ en: 'Presents' }) })
    expect(presents.json()).toMatchObject({ address: 'gifts', texts: names({ en: 'Presents' }) })
  })

  it('are kept in the order that was sent. The version goes up only where a place changes', async () => {
    const answer = await sort([gifts, linen, party])

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      collections: [{ ...gifts, version: 2 }, { ...linen, version: 2 }, party],
      mainLanguage: 'en',
    })
    expect((await all()).json()).toEqual(answer.json())
    expect((await add('Beach')).statusCode).toBe(201)
    expect((await read()).map(({ address }) => address)).toEqual(['gifts', 'summer-linen', 'party', 'beach'])
  })

  it.each<[string, (all: Collection[]) => object[]]>([
    ['misses one', ([first, ...others]) => [...others.slice(1), first!]],
    ['has one twice', (all) => [...all, all[0]!]],
    ['has one twice instead of another', ([first, , ...others]) => [first!, first!, ...others]],
    ['has one that nobody has', ([, ...others]) => [...others, { id: randomUUID(), version: 1 }]],
    ['has an old version of one', ([first, ...others]) => [...others, { ...first!, version: 7 }]],
  ])('refuse an order that %s, and nothing moves', async (_, change) => {
    const before = await read()
    const answer = await sort(change(before))

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/collections', code: 'changed' }],
    })
    expect(await read()).toEqual(before)
  })

  it('refuse the second of two people who opened the same version, and keep what the first one wrote', async () => {
    const first = await save(gifts, { texts: names({ en: 'Gifts', fr: 'Cadeaux' }) })
    const second = await save(gifts, { texts: names({ en: 'Gifts', ar: 'هدايا' }) })

    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(409)
    expect(second.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/version', code: 'changed' }],
    })
    expect((await read())[1]).toEqual(first.json())
  })

  const [, french, english] = names({ en: 'Coats' })

  // A save carries the whole thing: what is left out was forgotten, not emptied.
  it.each([
    ['has no name in the main language', names({ fr: 'Manteaux' }), '/texts/2/name', 'missing'],
    ['has a name without a letter or a digit', names({ en: 'Coats', ar: '…' }), '/texts/0/name', 'not-valid'],
    ['has a name that is too long', names({ en: 'x'.repeat(201) }), '/texts/2/name', 'too-long'],
    ['leaves out a language', [french, english], '/texts', 'not-valid'],
  ])('refuse one that %s, a new one and a known one', async (_, texts, field, code) => {
    const before = await read()
    const added = await app.inject({ method: 'POST', url: '/api/admin/ziwi/collections', payload: { texts } })

    for (const answer of [added, await save(gifts, { texts })]) {
      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
    }
    expect(await read()).toEqual(before)
  })

  it('say that none has this id', async () => {
    const answer = await save({ ...gifts, id: randomUUID() })

    expect(answer.statusCode).toBe(404)
    expect(answer.json()).toMatchObject({ type: 'about:blank', status: 404 })
  })

  describe('that several people save at the same moment', () => {
    // Whoever writes waits for this. Without a lock of their own two saves read the list before either of them writes.
    const hold = 'LOCK TABLE collection IN SHARE ROW EXCLUSIVE MODE'

    it('are both kept when both are new, each with an address and a place of its own', async () => {
      const answers = await savesDuring(pool, hold, [() => add('Beach'), () => add('Beach')])

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([201, 201])
      expect((await read()).slice(3).map(({ address }) => address)).toEqual(['beach', 'beach-2'])
      const { rows } = await pool.query('SELECT DISTINCT place FROM collection')
      expect(rows).toHaveLength(5)
    })

    it('are put into one order. The second one hears that it is another one by now', async () => {
      const answers = await savesDuring(pool, hold, [
        () => sort([party, gifts, linen]),
        () => sort([gifts, party, linen]),
      ])

      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 409])
      expect((await read()).map(({ id }) => id)).toEqual(ids(party, gifts, linen))
    })

    it('are in the way of nobody who reads them, or who saves a product in one', async () => {
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(hold)
        expect(await read()).toHaveLength(3)
        expect((await put('Cap', { collections: ids(gifts) })).statusCode).toBe(200)
      } finally {
        other.release(true)
      }
    })
  })

  async function open(name: string) {
    const { products } = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>()
    const { id } = products.find(({ texts }) => texts.some((text) => text.name === name))!
    return (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
  }
  /** Staff open a product, change it and save it. */
  async function put(name: string, change: object) {
    const opened = await open(name)
    return app.inject({
      method: 'PUT',
      url: `/api/admin/ziwi/products/${opened.id}`,
      payload: { ...opened, ...change },
    })
  }

  describe('of a product', () => {
    it('are kept by its one save, and it leaves each one that is not named any more', async () => {
      const opened = await open('Kaftan')
      expect(opened.collections).toEqual([])
      const first = await put('Kaftan', { collections: ids(party, linen, linen) })
      expect(first.statusCode).toBe(200)
      expect(first.json()).toEqual({
        ...opened,
        version: opened.version + 1,
        collections: ids(linen, party).sort(),
      })

      const second = await put('Kaftan', { collections: ids(gifts, party) })
      expect(second.json()).toMatchObject({ collections: ids(gifts, party).sort() })
      expect(await open('Kaftan')).toEqual(second.json())

      expect((await put('Kaftan', { collections: [] })).json()).toMatchObject({ collections: [] })
    })

    it('are never emptied by a save that does not speak of them', async () => {
      expect((await put('Kaftan', { collections: undefined })).statusCode).toBe(200)

      const stored = (await put('Kaftan', { collections: ids(gifts) })).json<Product>()
      const answer = await put('Kaftan', { collections: undefined })
      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [{ field: '/collections', code: 'missing' }],
      })
      expect(await open('Kaftan')).toEqual(stored)
    })

    it('are refused at the field of each one that is not there, beside each category that is not there', async () => {
      const opened = await open('Kaftan')
      // The id of a collection is none of a category.
      const answer = await put('Kaftan', {
        categories: ids(gifts),
        collections: [randomUUID(), gifts.id, randomUUID()],
      })

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [
          { field: '/categories/0', code: 'unknown' },
          { field: '/collections/0', code: 'unknown' },
          { field: '/collections/2', code: 'unknown' },
        ],
      })
      expect(await open('Kaftan')).toEqual(opened)

      const noId = await put('Kaftan', { collections: [gifts.id, 'gifts'] })
      expect(noId.statusCode).toBe(400)
      expect(noId.json()).toMatchObject({ fields: [{ field: '/collections/1', code: 'not-valid' }] })
    })
  })

  describe('in the shop', () => {
    const ask = (path: string) => app.inject(`/api/shop/ziwi/${path}`)
    const listed = async (path: string) => {
      const answer = await ask(`${path}?country=fr&language=en`)
      expect(answer.statusCode, path).toBe(200)
      return answer.json<Listed>().products.map(({ name }) => name)
    }

    // The case of the collections for D4-categories.test.ts, which waits for a word of the owner.
    it('list a product under each one that it was put in, and under its category, and under no other', async () => {
      const payload = { parentId: null, texts: names({ en: 'Dresses' }) }
      const dresses = (
        await app.inject({ method: 'POST', url: '/api/admin/ziwi/categories', payload })
      ).json<Collection>()
      const saved = await put('Kaftan', { categories: ids(dresses), collections: ids(linen, gifts) })
      expect(saved.statusCode).toBe(200)
      await put('Cap', { collections: ids(gifts) })

      expect(await listed('collections/summer-linen')).toEqual(['Kaftan'])
      expect(await listed('collections/gifts')).toEqual(['Cap', 'Kaftan'])
      expect(await listed('collections/party')).toEqual([])
      expect(await listed('categories/dresses')).toEqual(['Kaftan'])
    })

    it('answer in one language with a page of their products, and name what came in the main language', async () => {
      await save(gifts, { texts: names({ fr: 'Cadeaux', en: 'Gifts' }) })
      for (const name of ['Kaftan', 'Shirt', 'Cap']) await put(name, { collections: ids(gifts) })
      const page = async (page: number, language: string) =>
        (await ask(`collections/gifts?country=fr&language=${language}&size=2&page=${page}`)).json<Listed>()

      const first = await page(1, 'fr')
      expect(Object.keys(first).toSorted()).toEqual(
        ['address', 'inMainLanguage', 'mainLanguage', 'name', 'page', 'products', 'size', 'total'].toSorted(),
      )
      expect(first).toMatchObject({ address: 'gifts', name: 'Cadeaux', page: 1, size: 2, total: 3 })
      expect(first.products.map(({ name }) => name)).toEqual(['Cap', 'Shirt'])
      expect(first).not.toMatchObject({ inMainLanguage: expect.arrayContaining(['/name']) as string[] })
      const inArabic = await page(2, 'ar')
      expect(inArabic).toMatchObject({ name: 'Gifts', page: 2, total: 3, products: [{ name: 'Kaftan' }] })
      expect(inArabic).toMatchObject({ inMainLanguage: expect.arrayContaining(['/name']) as string[] })
      expect(await page(3, 'en')).toMatchObject({ page: 3, total: 3, products: [] })
    })

    it('may have the address of a category: the part before it tells them apart', async () => {
      const payload = { parentId: null, texts: names({ en: 'Gifts' }) }
      const category = (
        await app.inject({ method: 'POST', url: '/api/admin/ziwi/categories', payload })
      ).json<Collection>()
      expect(category.address).toBe(gifts.address)
      await put('Cap', { categories: ids(category), collections: [] })
      await put('Shirt', { categories: [], collections: ids(gifts) })
      await put('Kaftan', { categories: [], collections: [] })

      expect(await listed('categories/gifts')).toEqual(['Cap'])
      expect(await listed('collections/gifts')).toEqual(['Shirt'])
    })

    it('are at /api/shop/ziwi/addresses with their pages in each country that has something of them, in the order of staff', async () => {
      const lists = (...countries: string[]) => countries.map((country) => ({ country, pages: 1 }))
      await put('Cap', { collections: ids(linen, party) })
      await put('Shirt', { collections: ids(party) })
      await put('Kaftan', { collections: ids(gifts) })
      await sort([party, linen, gifts])
      // The kaftan is hidden, and the cap has no price in the United Kingdom.
      await pool.query(
        `UPDATE product SET is_shown = false WHERE id = (SELECT product_id FROM product_text WHERE name = 'Kaftan')`,
      )
      const priceOfCap = `currency = 'GBP' AND variant_id = (SELECT id FROM variant WHERE code = 'CAP-NAVY-M')`
      await pool.query(`UPDATE price SET holds_from = now() + interval '1 day' WHERE ${priceOfCap}`)
      try {
        const { collections } = (await ask('addresses')).json<{ collections: object[] }>()
        expect(collections).toEqual([
          { address: 'party', lists: lists('tn', 'fr', 'gb') },
          { address: 'summer-linen', lists: lists('tn', 'fr') },
        ])
        // One that has nothing to show is there all the same, and says so.
        expect(await listed('collections/gifts')).toEqual([])
        const inBritain = await ask('collections/summer-linen?country=gb&language=en')
        expect(inBritain.json()).toMatchObject({ total: 0, products: [] })
      } finally {
        await pool.query(`UPDATE price SET holds_from = now() - interval '1 day' WHERE ${priceOfCap}`)
        await pool.query('UPDATE product SET is_shown = true')
      }
    })

    it.each(['none', '%00', 'gifts%2Fparty', 'Gifts'])(
      'answer 404 for %s, an address that no collection has',
      async (address) => {
        const answer = await ask(`collections/${address}?country=fr&language=en`)

        expect(answer.statusCode).toBe(404)
        expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
      },
    )

    it('name each wrong parameter', async () => {
      const answer = await ask('collections/gifts?country=de&page=0')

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
})
