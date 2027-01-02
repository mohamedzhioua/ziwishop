import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { plainProduct, priceList, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Category {
  id: string
  version: number
  parentId: string | null
  address: string
  texts: { language: Language; name: string | null }[]
}
interface Product {
  id: string
  version: number
  texts: object[]
  colours: object[]
  categories: string[]
}

/** The names in all three languages, in the order of the answers. What is not given is missing. */
const names = (given: Partial<Record<Language, string>>) =>
  LANGUAGES.map((language) => ({ language, name: given[language] ?? null }))
const ids = (...categories: Category[]) => categories.map(({ id }) => id)
const anId = expect.stringMatching(/^[0-9a-f-]{36}$/) as string

// What holds for every save stands in refusals.test.ts.
describe('the categories', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const all = () => app.inject('/api/admin/ziwi/categories')
  const read = async () => (await all()).json<{ categories: Category[] }>().categories
  const add = (name: string, above?: Category) => {
    const payload = { parentId: above?.id ?? null, texts: names({ en: name }) }
    return app.inject({ method: 'POST', url: '/api/admin/ziwi/categories', payload })
  }
  const save = (category: Category, change: object = {}) =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/categories/${category.id}`, payload: { ...category, ...change } })
  /** To the top, when nothing is given to stand under. */
  const move = (category: Category, above?: Category) => save(category, { parentId: above?.id ?? null })
  const sort = (categories: object[]) =>
    app.inject({ method: 'PUT', url: '/api/admin/ziwi/categories', payload: { categories } })

  /** The tree as the admin shows it: each category with those above it, such as "Women/Dresses". */
  async function paths() {
    const categories = await read()
    const pathOf = ({ parentId, texts }: Category): string => {
      const above = categories.find(({ id }) => id === parentId)
      const name = texts.find(({ language }) => language === 'en')!.name!
      return above ? `${pathOf(above)}/${name}` : name
    }
    return categories.map(pathOf)
  }

  let women: Category
  let dresses: Category
  let summer: Category
  let shirts: Category
  let girls: Category
  let skirts: Category
  let gifts: Category

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const made = async (name: string, above?: Category) => (await add(name, above)).json<Category>()
    // Not in the order of the tree: a new one always comes last in its own level.
    women = await made('Women')
    girls = await made('Girls')
    gifts = await made('Gifts')
    dresses = await made('Dresses', women)
    skirts = await made('Skirts', girls)
    shirts = await made('Shirts', women)
    summer = await made('Summer', dresses)
    await pool.query('CREATE TABLE tree AS TABLE category; CREATE TABLE tree_text AS TABLE category_text')
  })
  // Each test begins with this same tree. To make it anew each time takes much longer.
  beforeEach(async () => {
    await pool.query(`DELETE FROM product_in_category; DELETE FROM category_text; DELETE FROM category;
      INSERT INTO category TABLE tree; INSERT INTO category_text TABLE tree_text`)
  })
  afterAll(() => app.close())

  it('come in the order of the menu, each after the one that it stands under, with its names and its address', async () => {
    const answer = await all()

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      categories: [women, dresses, summer, shirts, girls, skirts, gifts],
      mainLanguage: 'en',
    })
    expect(women).toEqual({ id: anId, version: 1, parentId: null, address: 'women', texts: names({ en: 'Women' }) })
    expect(summer).toEqual({
      id: anId,
      version: 1,
      parentId: dresses.id,
      address: 'women-dresses-summer',
      texts: names({ en: 'Summer' }),
    })
  })

  it('keep their names in three languages, and an empty one as missing', async () => {
    const first = await save(dresses, { texts: names({ ar: 'فساتين', fr: ' Robes ', en: 'Dress' }).toReversed() })
    expect(first.statusCode).toBe(200)
    expect(first.json()).toEqual({ ...dresses, version: 2, texts: names({ ar: 'فساتين', fr: 'Robes', en: 'Dress' }) })

    const second = await save(first.json(), { texts: names({ ar: '  ', fr: 'Robes', en: 'Dress' }) })
    expect(second.json()).toEqual({ ...dresses, version: 3, texts: names({ fr: 'Robes', en: 'Dress' }) })
    expect((await read())[1]).toEqual(second.json())
  })

  it('get an address once, from the names down to them. It stays when a name or a place changes', async () => {
    expect((await add('Dresses', women)).json()).toMatchObject({ address: 'women-dresses-2' })
    expect((await add('Dresses', women)).json()).toMatchObject({ address: 'women-dresses-3' })

    const ladies = (await save(women, { texts: names({ en: 'Ladies' }) })).json<Category>()
    expect(ladies.address).toBe('women')
    expect((await move(dresses, girls)).json()).toMatchObject({ parentId: girls.id, address: 'women-dresses' })
    expect((await read()).find(({ id }) => id === summer.id)).toEqual(summer)
    // Only one that is made now takes the names of now.
    expect((await add('Coats', ladies)).json()).toMatchObject({ address: 'ladies-coats' })
  })

  it('take all that stands below them along when they move, and come last in their new level', async () => {
    const moved = await move(dresses, girls)
    expect(moved.statusCode).toBe(200)
    expect(moved.json()).toEqual({ ...dresses, version: 2, parentId: girls.id })
    expect(await paths()).toEqual([
      'Women',
      'Women/Shirts',
      'Girls',
      'Girls/Skirts',
      'Girls/Dresses',
      'Girls/Dresses/Summer',
      'Gifts',
    ])

    await move(moved.json())
    expect((await paths()).slice(-3)).toEqual(['Gifts', 'Dresses', 'Dresses/Summer'])
  })

  it.each<[string, () => [Category, { id: string }], string]>([
    ['under itself', () => [gifts, gifts], 'not-valid'],
    ['under one directly below it', () => [girls, skirts], 'not-valid'],
    ['under one further down', () => [women, summer], 'not-valid'],
    ['to a fourth level', () => [gifts, summer], 'not-valid'],
    ['to a place where what is below it would be on a fourth level', () => [dresses, skirts], 'not-valid'],
    ['to a place where what is further down would be on a fourth level', () => [women, gifts], 'not-valid'],
    ['under one that is not there', () => [gifts, { id: randomUUID() }], 'unknown'],
  ])('are refused at the field when somebody moves one %s', async (_, choose, code) => {
    const before = await read()
    const [category, above] = choose()
    const answer = await save(category, { parentId: above.id, texts: names({ en: 'Renamed' }) })

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [{ field: '/parentId', code }] })
    expect(await read()).toEqual(before)
  })

  it('are refused at the field when a new one would stand on a fourth level, or under one that is not there', async () => {
    const before = await read()

    for (const [above, code] of [
      [summer, 'not-valid'],
      [{ ...summer, id: randomUUID() }, 'unknown'],
    ] as const) {
      const answer = await add('Beach', above)
      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [{ field: '/parentId', code }] })
    }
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
    expect((await read()).at(-1)).toEqual(first.json())
  })

  const [arabic, french, english] = names({ en: 'Coats' })

  // A save carries the whole thing: what is left out was forgotten, not emptied.
  it.each([
    ['has no name in the main language', { texts: names({ fr: 'Manteaux' }) }, '/texts/2/name', 'missing'],
    [
      'has a name without a letter or a digit',
      { texts: names({ en: 'Coats', ar: '…' }) },
      '/texts/0/name',
      'not-valid',
    ],
    ['has a name that is too long', { texts: names({ en: 'x'.repeat(201) }) }, '/texts/2/name', 'too-long'],
    ['leaves out a language', { texts: [french, english] }, '/texts', 'not-valid'],
    ['has a language twice', { texts: [arabic, english, english] }, '/texts', 'not-valid'],
    ['does not say where it stands', { parentId: undefined }, '/parentId', 'not-valid'],
    ['stands under something that is no id', { parentId: 'women' }, '/parentId', 'not-valid'],
  ])('refuse one that %s, a new one and a known one', async (_, change, field, code) => {
    const before = await read()
    const payload = { parentId: null, texts: names({ en: 'Coats' }), ...change }

    for (const answer of [
      await app.inject({ method: 'POST', url: '/api/admin/ziwi/categories', payload }),
      await save(gifts, payload),
    ]) {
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

  describe('and their order', () => {
    it('is the one that was sent, in each level by itself. The version goes up only where a place changes', async () => {
      const answer = await sort([summer, girls, shirts, gifts, women, dresses, skirts])

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual({
        categories: [
          { ...girls, version: 2 },
          skirts,
          { ...gifts, version: 2 },
          { ...women, version: 2 },
          { ...shirts, version: 2 },
          { ...dresses, version: 2 },
          summer,
        ],
        mainLanguage: 'en',
      })
      expect((await all()).json()).toEqual(answer.json())
    })

    it.each<[string, (all: Category[]) => object[]]>([
      ['misses one', ([first, ...others]) => [...others.slice(1), first!]],
      ['has one twice', (all) => [...all, all[0]!]],
      ['has one twice instead of another', ([first, , ...others]) => [first!, first!, ...others]],
      ['has one that nobody has', ([, ...others]) => [...others, { id: randomUUID(), version: 1 }]],
      ['has an old version of one', ([first, ...others]) => [...others, { ...first!, version: 7 }]],
    ])('is refused when it %s, and nothing moves', async (_, change) => {
      const before = await read()
      const answer = await sort(change(before))

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [{ field: '/categories', code: 'changed' }],
      })
      expect(await read()).toEqual(before)
    })
  })

  describe('that several people save at the same moment', () => {
    // Whoever writes waits for this. Without a lock of their own two saves read the tree before either of them writes.
    const hold = 'LOCK TABLE category IN SHARE ROW EXCLUSIVE MODE'
    const statuses = (answers: { statusCode: number }[]) => answers.map(({ statusCode }) => statusCode).sort()
    /** Two saves of which one is kept. The other one is refused at this field. */
    async function onlyOne(field: string, code: string, first: () => PromiseLike<Answer>, second: typeof first) {
      const answers = await savesDuring(pool, hold, [first, second])
      expect(statuses(answers)).toEqual([200, 409])
      const refused = answers.find(({ statusCode }) => statusCode === 409)!
      expect(refused.json()).toMatchObject({ type: '/problems/refused', fields: [{ field, code }] })
    }
    type Answer = Awaited<ReturnType<typeof save>>

    it('never make a circle: each of the two alone would be right', async () => {
      await onlyOne(
        '/parentId',
        'not-valid',
        () => move(gifts, girls),
        () => move(girls, gifts),
      )
      expect(await paths()).toHaveLength(7)
    })

    it('never make a fourth level: each of the two alone would be right', async () => {
      // Girls has one level below it, and so has Dresses.
      const boys = (await add('Boys')).json<Category>()
      await onlyOne(
        '/parentId',
        'not-valid',
        () => move(girls, boys),
        () => move(boys, gifts),
      )
      expect(await paths()).toHaveLength(8)
    })

    it('are put into one order. The second one hears that it is another one by now', async () => {
      const stored = await read()
      await onlyOne(
        '/categories',
        'changed',
        () => sort([girls, women, gifts, dresses, shirts, skirts, summer]),
        () => sort(stored.toReversed()),
      )
    })

    it('are both kept when both are new, and each has an address of its own', async () => {
      const answers = await savesDuring(pool, hold, [() => add('Coats', women), () => add('Coats', women)])

      expect(statuses(answers)).toEqual([201, 201])
      const addresses = answers.map((answer) => answer.json<Category>().address).sort()
      expect(addresses).toEqual(['women-coats', 'women-coats-2'])
      expect((await paths()).filter((path) => path === 'Women/Coats')).toHaveLength(2)
    })

    it('are in the way of nobody who reads them, or who saves a product in one', async () => {
      const texts = names({ en: 'Coat' }).map((text) => ({ ...text, description: null }))
      const coat = (
        await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', payload: { texts } })
      ).json<Product>()
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(hold)
        expect(await read()).toHaveLength(7)
        const payload = { ...coat, categories: ids(gifts) }
        const saved = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${coat.id}`, payload })
        expect(saved.json()).toMatchObject({ categories: ids(gifts) })
      } finally {
        other.release(true)
      }
    })
  })

  describe('of a product', () => {
    let coat: Product

    const open = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
    const saveProduct = (product: Product, change: object) =>
      app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${product.id}`, payload: { ...product, ...change } })
    const named = (name: string) => names({ en: name }).map((text) => ({ ...text, description: null }))

    beforeEach(async () => {
      const payload = { texts: named('Coat') }
      coat = (await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', payload })).json<Product>()
    })

    it('are kept by its one save, and it leaves each one that is not named any more', async () => {
      expect(coat.categories).toEqual([])
      const first = await saveProduct(coat, { categories: ids(skirts, dresses, dresses) })
      expect(first.statusCode).toBe(200)
      expect(first.json()).toEqual({ ...coat, version: 2, categories: ids(dresses, skirts).sort() })

      const second = await saveProduct(first.json(), { categories: ids(gifts, dresses), texts: named('Jacket') })
      expect(second.json()).toMatchObject({
        version: 3,
        categories: ids(dresses, gifts).sort(),
        texts: named('Jacket'),
      })
      expect(await open(coat.id)).toEqual(second.json())

      expect((await saveProduct(second.json(), { categories: [] })).json()).toMatchObject({ categories: [] })
    })

    it('are never emptied by a save that does not speak of them', async () => {
      const change = { categories: undefined, texts: named('Jacket') }
      const inNone = await saveProduct(coat, change)
      expect(inNone.statusCode).toBe(200)

      const stored = (await saveProduct(inNone.json(), { categories: ids(gifts) })).json<Product>()
      const answer = await saveProduct(stored, change)
      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [{ field: '/categories', code: 'missing' }],
      })
      expect(await open(coat.id)).toEqual(stored)
    })

    it('are refused at the field of each one that is not there, with everything else that is wrong', async () => {
      const variants = [{ sizeId: randomUUID(), code: 'COAT', prices: priceList(100) }]
      const colours = [{ texts: names({ en: 'Navy' }), variants }]
      const categories = [randomUUID(), gifts.id, randomUUID()]
      const answer = await saveProduct(coat, { texts: named('Jacket'), colours, categories })

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [
          { field: '/colours/0/variants/0/sizeId', code: 'unknown' },
          { field: '/categories/0', code: 'unknown' },
          { field: '/categories/2', code: 'unknown' },
        ],
      })
      expect(await open(coat.id)).toEqual(coat)
    })

    it('names a value that is no id', async () => {
      const answer = await saveProduct(coat, { categories: [gifts.id, 'gifts'] })

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ fields: [{ field: '/categories/1', code: 'not-valid' }] })
    })

    it('stay when somebody else moves or renames one before the product is saved', async () => {
      const opened = (await saveProduct(coat, { categories: ids(dresses) })).json<Product>()
      await save(dresses, { parentId: girls.id, texts: names({ en: 'Gowns' }) })
      const answer = await saveProduct(opened, { texts: named('Jacket') })

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toMatchObject({ texts: named('Jacket'), categories: ids(dresses) })
    })

    // No route deletes a category. Whoever does it in the database is no reason for a fault of the server.
    it('are refused when one goes away at the same moment, and nothing of the save stays', async () => {
      const remove = `DELETE FROM category_text WHERE category_id = '${gifts.id}'; DELETE FROM category WHERE id = '${gifts.id}'`
      const change = { categories: ids(gifts), texts: named('Jacket') }
      const [answer] = await savesDuring(pool, remove, [() => saveProduct(coat, change)])

      expect(answer!.statusCode).toBe(409)
      expect(answer!.json()).toMatchObject({ fields: [{ field: '/categories/0', code: 'unknown' }] })
      expect(await open(coat.id)).toEqual(coat)
    })
  })

  describe('and what the shop lists in them', () => {
    /** Null: no category has this address. */
    const listed = async (address: string, page = 1, size = 24) => {
      const asked = `${encodeURIComponent(address)}?country=fr&language=en&page=${page}&size=${size}`
      const answer = await app.inject(`/api/shop/ziwi/categories/${asked}`)
      return answer.statusCode === 404 ? null : answer.json<{ products: object[] }>()
    }

    beforeAll(async () => {
      await pool.query('TRUNCATE product CASCADE')
      for (const name of ['Kaftan', 'Shirt', 'Cap']) await fillIn(app, plainProduct(name))
    })
    beforeEach(async () => {
      // Kaftan, the oldest, is in two of them, and one stands below the other.
      const into =
        'INSERT INTO product_in_category (product_id, category_id) SELECT product_id, $2 FROM product_text WHERE name = $1'
      for (const [name, { id }] of [
        ['Kaftan', dresses],
        ['Kaftan', summer],
        ['Shirt', shirts],
        ['Cap', women],
        ['Cap', gifts],
      ] as const) {
        await pool.query(into, [name, id])
      }
    })

    it('comes in pages, each product once and the newest first, with how many there are', async () => {
      const first = await listed('women', 1, 2)
      expect(first).toMatchObject({ page: 1, size: 2, total: 3, products: [{ name: 'Cap' }, { name: 'Shirt' }] })
      expect(first!.products).toHaveLength(2)
      expect(await listed('women', 2, 2)).toMatchObject({ page: 2, total: 3, products: [{ name: 'Kaftan' }] })
      expect(await listed('women', 3, 2)).toMatchObject({ page: 3, total: 3, products: [] })
    })

    it('leaves out what the shop does not show, and is empty where nothing is', async () => {
      await pool.query(`UPDATE colour SET address = NULL WHERE address = 'shirt-navy'`)

      expect(await listed('women')).toMatchObject({ total: 2, products: [{ name: 'Cap' }, { name: 'Kaftan' }] })
      expect(await listed('women-shirts')).toMatchObject({ total: 0, products: [] })
      expect(await listed('girls')).toMatchObject({ total: 0, products: [] })
    })

    it('says that no category has this address', async () => {
      for (const address of ['dresses', 'women-', 'Women', '\0']) expect(await listed(address)).toBeNull()
    })
  })
})
