import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { addPicture, inEachCurrency, plainProduct, priceList, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Text {
  language: Language
  name: string | null
  description: string | null
}
interface Variant {
  id: string
  sizeId: string
  code: string
  prices: { currency: string; amount: number | null }[]
  forSale: boolean
}
interface Colour {
  id: string
  missing: string[]
  texts: Pick<Text, 'language' | 'name'>[]
  variants: Variant[]
  model: null
}
interface Product {
  id: string
  version: number
  state: string
  texts: Text[]
  colours: Colour[]
  facts: object
  currencies: string[]
  mainLanguage: Language
}

/** All three languages, in the order of the answers. What is not given is missing. */
const texts = (given: Partial<Record<Language, Partial<Text>>>): Text[] =>
  LANGUAGES.map((language) => ({ language, name: null, description: null, ...given[language] }))

/** The same for the names of a colour. It has no id, so it is a new one. */
const colour = (names: Partial<Record<Language, string>>) => ({
  texts: LANGUAGES.map((language) => ({ language, name: names[language] ?? null })),
  variants: [],
  model: null,
})
/** Nobody has said anything yet. What a save does with facts stands in product-facts.test.ts. */
const facts = {
  fit: null,
  fabric: [],
  lining: [],
  care: LANGUAGES.map((language) => ({ language, text: null })),
  origin: null,
}
const anId = expect.stringMatching(/^[0-9a-f-]{36}$/) as string
/** What the answer says of each colour that is new. */
const missing = ['size-for-sale', 'picture']
const currencies = ['TND', 'EUR', 'GBP']

// What holds for every save stands in refusals.test.ts.
describe('the save of a product', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const add = (texts: unknown) => app.inject({ method: 'POST', url: '/api/admin/products', payload: { texts } })
  const read = async (id: string) => (await app.inject(`/api/admin/products/${id}`)).json<Product>()
  /** Without colours, because most of these products have none. */
  const save = (id: string, sent: object) =>
    app.inject({ method: 'PUT', url: `/api/admin/products/${id}`, payload: { colours: [], ...sent } })
  const coat = async () => (await add(texts({ en: { name: 'Coat', description: 'Warm.' } }))).json<Product>()

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  afterAll(() => app.close())

  it('keeps a new product with its name alone. The admin lists it, and the shop does not', async () => {
    const answer = await add(texts({ en: { name: ' Kaftan ' } }))

    expect(answer.statusCode).toBe(201)
    const kept = answer.json<Product>()
    expect(kept).toEqual({
      id: anId,
      version: 1,
      state: 'not-shown',
      texts: texts({ en: { name: 'Kaftan' } }),
      colours: [],
      categories: [],
      facts,
      sizeGuideId: null,
      stock: [],
      currencies,
      mainLanguage: 'en',
    })
    expect(await read(kept.id)).toEqual(kept)
    const listed = { id: kept.id, state: 'not-shown', texts: kept.texts, colours: [] }
    expect((await app.inject('/api/admin/products')).json()).toMatchObject({ total: 1, products: [listed] })
    expect((await app.inject('/api/shop/products?country=fr&language=en')).json()).toMatchObject({
      total: 0,
      products: [],
    })
  })

  it('keeps each text in its own language, in whatever order they come, and an empty one as missing', async () => {
    const { id, version } = await coat()
    const sent = texts({
      en: { name: 'Long coat', description: '  ' },
      ar: { name: 'معطف', description: 'دافئ.' },
      fr: { name: '', description: 'Chaud.\nEn laine.' },
    })
    const answer = await save(id, { version, texts: sent.toReversed() })

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      id,
      version: 2,
      state: 'not-shown',
      texts: texts({
        en: { name: 'Long coat' },
        ar: { name: 'معطف', description: 'دافئ.' },
        fr: { description: 'Chaud.\nEn laine.' },
      }),
      colours: [],
      categories: [],
      facts,
      sizeGuideId: null,
      stock: [],
      currencies,
      mainLanguage: 'en',
    })
    expect(await read(id)).toEqual(answer.json())
  })

  it('refuses the second of two people who opened the same version, and keeps what the first one wrote', async () => {
    const { id, version } = await coat()
    const first = await save(id, { version, texts: texts({ en: { name: 'Coat' }, fr: { name: 'Manteau' } }) })
    const second = await save(id, { version, texts: texts({ en: { name: 'Coat' }, ar: { name: 'معطف' } }) })

    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(409)
    expect(second.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/version', code: 'changed' }],
    })
    expect(await read(id)).toEqual(first.json())
  })

  it('keeps one of several saves of the same version that come at the same moment, and refuses the others', async () => {
    const { id, version } = await coat()
    const names = ['Coat 1', 'Coat 2', 'Coat 3', 'Coat 4', 'Coat 5']
    const answers = await Promise.all(names.map((name) => save(id, { version, texts: texts({ en: { name } }) })))

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409, 409, 409, 409])
    const kept = answers.find(({ statusCode }) => statusCode === 200)!
    expect(await read(id)).toEqual(kept.json())
    expect(kept.json()).toMatchObject({ version: 2 })
  })

  it('keeps each of ten saves of ten different products that come at the same moment', async () => {
    const opened: Product[] = []
    while (opened.length < 10) opened.push(await coat())
    const named = opened.map((_, at) => texts({ en: { name: `Coat ${at}` } }))
    const answers = await Promise.all(opened.map(({ id, version }, at) => save(id, { version, texts: named[at] })))

    expect(answers.map(({ statusCode }) => statusCode)).toEqual(opened.map(() => 200))
    for (const [at, { id }] of opened.entries()) {
      expect(await read(id)).toEqual({
        id,
        version: 2,
        state: 'not-shown',
        texts: named[at],
        colours: [],
        categories: [],
        facts,
        sizeGuideId: null,
        stock: [],
        currencies,
        mainLanguage: 'en',
      })
    }
  })

  it('keeps each of ten new products that come at the same moment', async () => {
    const named = Array.from({ length: 10 }, (_, at) => texts({ en: { name: `Scarf ${at}` } }))
    const answers = await Promise.all(named.map((texts) => add(texts)))

    expect(answers.map(({ statusCode }) => statusCode)).toEqual(named.map(() => 201))
    for (const [at, answer] of answers.entries()) {
      const { id } = answer.json<Product>()
      expect(await read(id)).toEqual({
        id,
        version: 1,
        state: 'not-shown',
        texts: named[at],
        colours: [],
        categories: [],
        facts,
        sizeGuideId: null,
        stock: [],
        currencies,
        mainLanguage: 'en',
      })
    }
  })

  it('does not change an address with a name', async () => {
    await fillIn(app, plainProduct('Scarf'))
    const { rows } = await pool.query<{ id: string }>(
      `SELECT product_id AS id FROM colour WHERE address = 'scarf-navy'`,
    )
    const { id, version, colours } = await read(rows[0]!.id)
    const renamed = [{ ...colours[0], texts: colour({ en: 'Dark blue' }).texts }]
    await save(id, { version, texts: texts({ en: { name: 'Shawl' } }), colours: renamed })

    const shop = await app.inject('/api/shop/products/scarf-navy?country=fr&language=en')
    expect(shop.json()).toMatchObject({ name: 'Shawl', colour: { address: 'scarf-navy', name: 'Dark blue' } })
  })

  it.each([
    ['no name in the main language', { en: { name: ' ' }, fr: { name: 'Manteau' } }, '/texts/2/name', 'missing'],
    ['a name without a letter or a digit', { en: { name: '– !' } }, '/texts/2/name', 'not-valid'],
    ['a name that is too long', { en: { name: 'x'.repeat(201) } }, '/texts/2/name', 'too-long'],
    ['a zero byte', { en: { name: 'Coat' }, ar: { description: 'مع\0طف' } }, '/texts/0/description', 'not-valid'],
    [
      'a description that is too long',
      { en: { name: 'Coat' }, fr: { description: 'x'.repeat(5_001) } },
      '/texts/1/description',
      'too-long',
    ],
  ] as const)('refuses %s, for a new product and for a known one', async (_, given, field, code) => {
    const { id, version, ...stored } = await coat()

    for (const answer of [await add(texts(given)), await save(id, { version, texts: texts(given) })]) {
      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
    }
    expect(await read(id)).toEqual({ id, version, ...stored })
  })

  it('names everything that is wrong at once', async () => {
    const answer = await add(texts({ ar: { name: 'x'.repeat(201) }, fr: { name: '…' }, en: { description: 'Warm.' } }))

    expect(answer.json()).toMatchObject({
      fields: [
        { field: '/texts/0/name', code: 'too-long' },
        { field: '/texts/1/name', code: 'not-valid' },
        { field: '/texts/2/name', code: 'missing' },
      ],
    })
  })

  const [arabic, french, english] = texts({ en: { name: 'Coat' } })

  // A save carries the whole thing: what is left out is never taken for something that was emptied.
  it.each([
    ['leaves out a language', { texts: [french, english] }, '/texts', 'not-valid'],
    ['has a language twice instead of another', { texts: [french, english, english] }, '/texts', 'not-valid'],
    ['has a language twice', { texts: [arabic, french, english, english] }, '/texts', 'not-valid'],
    [
      'leaves out a text',
      { texts: [arabic, { language: 'fr', name: null }, english] },
      '/texts/1/description',
      'missing',
    ],
    ['leaves out the texts', { texts: undefined }, '/texts', 'not-valid'],
    ['leaves out the colours', { colours: undefined }, '/colours', 'not-valid'],
    ['leaves out the version', { version: undefined }, '/version', 'missing'],
  ])('refuses a save that %s', async (_, change, field, code) => {
    const stored = await coat()
    const answer = await save(stored.id, { ...stored, ...change })

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ fields: [{ field, code }] })
    expect(await read(stored.id)).toEqual(stored)
  })

  it.each([
    ['1.5', 1.5, 'not-a-whole-number'],
    ['zero', 0, 'too-small'],
    ['a number that no column can hold', 2 ** 31, 'too-large'],
    ['one that no save can raise any more', 2 ** 31 - 1, 'too-large'],
  ])('refuses %s as a version', async (_, version, code) => {
    const { id, texts } = await coat()
    const answer = await save(id, { version, texts })

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ fields: [{ field: '/version', code }] })
  })

  it('says that no product has this id, and names an id that is none', async () => {
    const payload = { version: 1, texts: texts({ en: { name: 'Coat' } }), colours: [] }
    const unknown = `/api/admin/products/${randomUUID()}`
    const none = '/api/admin/products/coat'

    for (const answer of [await app.inject(unknown), await app.inject({ method: 'PUT', url: unknown, payload })]) {
      expect(answer.statusCode).toBe(404)
      expect(answer.json()).toMatchObject({ type: 'about:blank', status: 404 })
    }
    for (const answer of [await app.inject(none), await app.inject({ method: 'PUT', url: none, payload })]) {
      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ fields: [{ field: 'id', code: 'not-valid' }] })
    }
  })

  describe('with colours', () => {
    /** A coat in navy, sand and black, as staff have it on their page. */
    const inThreeColours = async () => {
      const { id, version, texts } = await coat()
      const colours = [colour({ en: 'Navy' }), colour({ en: 'Sand' }), colour({ en: 'Black' })]
      const answer = await save(id, { version, texts, colours })
      expect(answer.statusCode).toBe(200)
      return answer.json<Product>()
    }

    it('refuses more colours or sizes than any product has', async () => {
      const stored = await coat()
      const navy = colour({ en: 'Navy' })
      const size = { sizeId: randomUUID(), code: 'NAVY-S', prices: priceList(5990) }
      const wrong = [
        { colours: Array.from({ length: 51 }, () => navy), field: '/colours' },
        { colours: [{ ...navy, variants: Array.from({ length: 101 }, () => size) }], field: '/colours/0/variants' },
      ]
      for (const { colours, field } of wrong) {
        const answer = await save(stored.id, { ...stored, colours })
        expect(answer.statusCode).toBe(400)
        expect(answer.json()).toMatchObject({ fields: [{ field, code: 'too-long' }] })
      }
    })

    it('keeps their names in three languages and their order, and gives a new one its id', async () => {
      const stored = await coat()
      const navy = colour({ ar: 'كحلي', fr: 'Bleu marine', en: ' Navy ' })
      const first = await save(stored.id, { ...stored, colours: [navy, colour({ en: 'Sand' })] })

      expect(first.statusCode).toBe(200)
      const kept = first.json<Product>()
      expect(kept).toEqual({
        ...stored,
        version: 2,
        colours: [
          { id: anId, missing, pictures: [], ...colour({ ar: 'كحلي', fr: 'Bleu marine', en: 'Navy' }) },
          { id: anId, missing, pictures: [], ...colour({ en: 'Sand' }) },
        ],
      })

      const [oldNavy, oldSand] = kept.colours
      const renamed = { id: oldNavy!.id, missing, pictures: [], ...colour({ ar: 'كحلي', en: 'Dark blue' }) }
      const second = await save(stored.id, { ...kept, colours: [oldSand, colour({ en: 'Black' }), renamed] })

      expect(second.statusCode).toBe(200)
      const black = { id: anId, missing, pictures: [], ...colour({ en: 'Black' }) }
      expect(second.json<Product>().colours).toEqual([oldSand, black, renamed])
      expect(await read(stored.id)).toEqual(second.json())
    })

    it('lists a new one in the admin, without an address and without a size, and not in the shop', async () => {
      const { id, colours } = await inThreeColours()
      const listed = colours.map(({ texts }) => ({ address: null, missing, texts, variants: [] }))
      const admin = (await app.inject('/api/admin/products')).json<{ products: { id: string; colours: unknown }[] }>()
      const shop = (await app.inject('/api/shop/products?country=fr&language=en')).json<{
        products: { name: string }[]
      }>()

      expect(admin.products.find((product) => product.id === id)!.colours).toEqual(listed)
      expect(shop.products.map(({ name }) => name)).not.toContain('Coat')
    })

    it('shows those from before in the order in which they were added', async () => {
      const { id } = await coat()
      // The table had no place for a colour then, and the migration gave them all the same one. The oldest is written last
      // here, so only its id can bring it to the front.
      for (const [name, age] of [
        ['Black', '-1 hour'],
        ['Navy', '-2 hours'],
        ['Sand', '-3 hours'],
      ]) {
        const row = 'INSERT INTO colour (id, product_id) VALUES (uuidv7($1::interval), $2) RETURNING id'
        const { rows } = await pool.query<{ id: string }>(row, [age, id])
        const text = `INSERT INTO colour_text (colour_id, language, name) VALUES ($1, 'en', $2)`
        await pool.query(text, [rows[0]!.id, name])
      }

      const { colours } = await read(id)
      expect(colours.map(({ texts }) => texts)).toEqual(
        ['Sand', 'Navy', 'Black'].map((name) => colour({ en: name }).texts),
      )
    })

    // All of these are one rule: a save names each colour that is stored, once, and no other. When it says no, the version
    // is raised already. That is undone too.
    it.each<[string, (colours: Colour[], other: Colour) => object[]]>([
      ['misses a colour', ([navy, , black]) => [navy!, black!]],
      ['misses a colour and brings a new one', ([navy, , black]) => [navy!, colour({ en: 'Sand' }), black!]],
      ['has the same colour twice', ([navy, ...others]) => [navy!, ...others, navy!]],
      ['has a colour twice instead of another', ([navy, sand]) => [navy!, sand!, sand!]],
      ['has a colour that nobody has', (colours) => [...colours, { id: randomUUID(), ...colour({ en: 'Red' }) }]],
      ['has a colour of another product', (colours, other) => [...colours, { ...other, ...colour({ en: 'Red' }) }]],
    ])('refuses a save that %s, and nothing of it stays', async (_, change) => {
      const stored = await inThreeColours()
      const other = await inThreeColours()
      const answer = await save(stored.id, {
        version: stored.version,
        texts: texts({ en: { name: 'Jacket' } }),
        colours: change(stored.colours, other.colours[0]!),
      })

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [{ field: '/colours', code: 'changed' }],
      })
      expect(await read(stored.id)).toEqual(stored)
      expect(await read(other.id)).toEqual(other)
    })

    it('keeps the new one of the first of several people who add one at the same moment', async () => {
      const stored = await inThreeColours()
      const added = ['Red', 'Green', 'Blue', 'White', 'Grey'].map((name) => colour({ en: name }))
      const answers = await Promise.all(
        added.map((one) => save(stored.id, { ...stored, colours: [...stored.colours, one] })),
      )

      const refused = answers.filter(({ statusCode }) => statusCode !== 200)
      expect(refused.map(({ statusCode }) => statusCode)).toEqual([409, 409, 409, 409])
      for (const answer of refused) {
        expect(answer.json()).toMatchObject({ fields: [{ field: '/version', code: 'changed' }] })
      }
      const kept = answers.find(({ statusCode }) => statusCode === 200)!.json<Product>()
      expect(kept.colours).toHaveLength(4)
      expect(await read(stored.id)).toEqual(kept)
    })

    const [arabicName, frenchName, englishName] = colour({ en: 'Red' }).texts

    it.each([
      ['no name in the main language', colour({ fr: 'Rouge' }), '/colours/2/texts/2/name', 'missing'],
      ['a name without a letter or a digit', colour({ en: 'Red', ar: '…' }), '/colours/2/texts/0/name', 'not-valid'],
      ['a name that is too long', colour({ en: 'x'.repeat(201) }), '/colours/2/texts/2/name', 'too-long'],
      ['a language less', { texts: [frenchName, englishName], variants: [] }, '/colours/2/texts', 'not-valid'],
      [
        'a language twice',
        { texts: [arabicName, englishName, englishName], variants: [] },
        '/colours/2/texts',
        'not-valid',
      ],
      ['no word about its sizes', { texts: colour({ en: 'Red' }).texts }, '/colours/2/variants', 'not-valid'],
      ['an id that is none', { id: 'red', ...colour({ en: 'Red' }) }, '/colours/2/id', 'not-valid'],
    ])('refuses a colour with %s, at its field', async (_, wrong, field, code) => {
      const stored = await inThreeColours()
      const [navy, sand, black] = stored.colours
      const answer = await save(stored.id, { ...stored, colours: [navy, sand, wrong, black] })

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
      expect(await read(stored.id)).toEqual(stored)
    })
  })

  describe('with the sizes of its colours', () => {
    let size: Record<'S' | 'M' | 'L' | 'XL', string>

    /** One size of a colour, with a price in each currency. It has no id, so it is a new one. */
    const variant = (sizeId: string, code: string, euros = 5990) => ({
      sizeId,
      code,
      prices: priceList(euros),
      forSale: true,
    })
    /** The usual prices with another one at this place of the list. */
    const pricesWith = (place: number, price: object) => (priceList(5990) as object[]).with(place, price)

    /** A coat in navy and sand, each in S and M, with codes that begin with this word. */
    const inTwoSizes = async (word: string) => {
      const { id, version, texts } = await coat()
      const colours = ['Navy', 'Sand'].map((name) => ({
        ...colour({ en: name }),
        variants: [variant(size.S, `${word}-${name}-S`), variant(size.M, `${word}-${name}-M`)],
      }))
      const answer = await save(id, { version, texts, colours })
      expect(answer.statusCode).toBe(200)
      return answer.json<Product>()
    }
    /** The colours of a product, with these variants in the first one. */
    const withVariants = ({ colours: [first, ...others] }: Product, variants: object[]) => [
      { ...first!, variants },
      ...others,
    ]
    const taken = (field: string) => ({ field, code: 'taken' })

    beforeAll(async () => {
      // The sizes come with the first product that is filled in.
      await fillIn(app, plainProduct('Cap'))
      const { sizes } = (await app.inject('/api/admin/sizes')).json<{ sizes: { id: string; name: string }[] }>()
      size = Object.fromEntries(sizes.map(({ id, name }) => [name, id])) as typeof size
    })

    it('keeps a code in capitals and three prices for each, in the order of the lists, and gives a new one its id', async () => {
      const stored = await coat()
      // The largest one is 2,147,483.647 dinars.
      const [smallest, largest] = [1, 2 ** 31 - 1].map((amount) => currencies.map((currency) => ({ currency, amount })))
      const [inMedium, inSmall] = [variant(size.M, ' kept-m '), variant(size.S, 'Kept_1.0/s')]
      const navy = {
        ...colour({ en: 'Navy' }),
        variants: [
          { ...inMedium, prices: smallest },
          { ...inSmall, prices: inSmall.prices.toReversed() },
        ],
      }
      const first = await save(stored.id, { ...stored, colours: [navy] })

      expect(first.statusCode).toBe(200)
      const kept = first.json<Product>()
      expect(kept.colours[0]!.variants).toEqual([
        { id: anId, ...variant(size.S, 'KEPT_1.0/S') },
        { id: anId, ...variant(size.M, 'KEPT-M'), prices: smallest },
      ])

      const [small, medium] = kept.colours[0]!.variants
      const changed = { ...medium!, code: 'M'.repeat(40), prices: largest }
      const large = variant(size.L, 'KEPT-L')
      const second = await save(stored.id, { ...kept, colours: withVariants(kept, [large, changed, small!]) })

      expect(second.statusCode).toBe(200)
      expect(second.json<Product>().colours[0]!.variants).toEqual([small, changed, { id: anId, ...large }])
      expect(await read(stored.id)).toEqual(second.json())
    })

    it('writes a row for a price only when it is another one than today, and none for the other currencies', async () => {
      const stored = await inTwoSizes('ROWS')
      const pounds = (amount: number) => ({ currency: 'GBP', amount })
      const [small, medium] = stored.colours[0]!.variants
      const ids = stored.colours.flatMap(({ variants }) => variants.map(({ id }) => id))
      const rows = async () => {
        const question = 'SELECT variant_id, amount, currency FROM price WHERE variant_id = ANY($1) ORDER BY id'
        return (await pool.query<object>(question, [ids])).rows
      }
      const atFirst = ids.flatMap((id) => priceList(5990).map((price) => ({ variant_id: id, ...price })))
      expect(await rows()).toEqual(atFirst)

      const renamed = withVariants(stored, [{ ...small!, code: 'ROWS-SMALL' }, medium!])
      const second = (await save(stored.id, { ...stored, colours: renamed })).json<Product>()
      expect(second.version).toBe(stored.version + 1)
      expect(await rows()).toEqual(atFirst)

      const dearer = withVariants(second, [small!, { ...medium!, prices: pricesWith(2, pounds(6490)) }])
      const third = (await save(stored.id, { ...second, colours: dearer })).json<Product>()
      expect(await rows()).toEqual([...atFirst, { variant_id: medium!.id, ...pounds(6490) }])

      // The first price again is another one than today's.
      const answer = await save(stored.id, { ...third, colours: withVariants(third, [small!, medium!]) })
      expect(answer.json<Product>().colours).toEqual(stored.colours)
      expect(await rows()).toEqual([
        ...atFirst,
        { variant_id: medium!.id, ...pounds(6490) },
        { variant_id: medium!.id, ...pounds(inEachCurrency(5990).GBP) },
      ])
    })

    // Until the smallest price was one coin, staff could save this one.
    it('still shows a price of 0 that is stored, and keeps its product once the price is corrected', async () => {
      const stored = await inTwoSizes('FREE')
      const [small, medium] = stored.colours[0]!.variants
      const free = 'INSERT INTO price (variant_id, amount, currency, holds_from) VALUES ($1, 0, $2, now())'
      await pool.query(free, [small!.id, 'EUR'])
      const opened = await read(stored.id)
      const nothing = pricesWith(1, { currency: 'EUR', amount: 0 })
      expect(opened.colours).toEqual(withVariants(stored, [{ ...small!, prices: nothing }, medium!]))

      const refused = await save(stored.id, opened)
      expect(refused.statusCode).toBe(400)
      expect(refused.json()).toMatchObject({
        fields: [{ field: '/colours/0/variants/0/prices/1/amount', code: 'too-small' }],
      })
      const kept = await save(stored.id, { ...opened, colours: stored.colours })
      expect(kept.json()).toEqual({ ...stored, version: stored.version + 1 })
    })

    it('lets variants change codes with each other, also those of two colours', async () => {
      const stored = await inTwoSizes('TURN')
      const [navy, sand] = stored.colours as [Colour, Colour]
      const [navyS, navyM] = navy.variants as [Variant, Variant]
      const [sandS, sandM] = sand.variants as [Variant, Variant]
      const turned = [
        {
          ...navy,
          variants: [
            { ...navyS, code: navyM.code },
            { ...navyM, code: sandS.code },
          ],
        },
        { ...sand, variants: [{ ...sandS, code: navyS.code }, sandM] },
      ]
      const answer = await save(stored.id, { ...stored, colours: turned })

      expect(answer.statusCode).toBe(200)
      expect(answer.json<Product>().colours).toEqual(turned)
    })

    it('keeps one of several products that get the same codes at the same moment, and names every code to the others', async () => {
      // Each brings them in an order of its own. Written in that order, the saves would wait for each other in a circle.
      const sizes = [size.S, size.M, size.L, size.XL]
      for (const round of [1, 2, 3]) {
        const opened: Product[] = []
        while (opened.length < 6) opened.push(await coat())
        const answers = await Promise.all(
          opened.map((product, nth) => {
            const variants = sizes.map((sizeId, at) => variant(sizeId, `MEET-${round}-${(at + nth) % 4}`))
            const colours = [{ ...colour({ en: 'Navy' }), variants: nth % 2 === 0 ? variants : variants.toReversed() }]
            return save(product.id, { ...product, colours })
          }),
        )

        expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409, 409, 409, 409, 409])
        for (const [at, answer] of answers.entries()) {
          if (answer.statusCode === 200) continue
          expect(answer.json()).toMatchObject({
            type: '/problems/refused',
            fields: sizes.map((_, nth) => taken(`/colours/0/variants/${nth}/code`)),
          })
          expect(await read(opened[at]!.id)).toEqual(opened[at])
        }
      }
    })

    it('leaves nothing behind when somebody takes a code after the texts, the colours and the prices are written', async () => {
      const stored = await inTwoSizes('LATE')
      const [navy, sand] = stored.colours as [Colour, Colour]
      const red = { ...colour({ en: 'Red' }), variants: [variant(size.S, 'LATE-RED-S'), variant(size.M, 'LATE-RED-M')] }
      const cheaper = navy.variants.map((one) => ({ ...one, prices: priceList(1000) }))
      const written = async () => {
        const counts = ['colour', 'colour_text', 'variant', 'price'].map((table) => `(SELECT count(*) FROM ${table})`)
        return (await pool.query<object>(`SELECT ${counts.map((count, at) => `${count} AS n${at}`).join(', ')}`))
          .rows[0]
      }
      const before = await written()

      // The other one holds the code and ends only when ours waits for it. So the two meet each time.
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(`UPDATE variant SET code = 'LATE-RED-M' WHERE code = 'CAP-NAVY-M'`)
        const sent = { version: stored.version, texts: texts({ en: { name: 'Jacket' } }) }
        const answer = save(stored.id, { ...sent, colours: [sand, { ...navy, variants: cheaper }, red] })
        const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000 }).toBe(1)
        await other.query('COMMIT')

        expect((await answer).statusCode).toBe(409)
        expect((await answer).json()).toMatchObject({ fields: [taken('/colours/2/variants/1/code')] })
      } finally {
        other.release(true)
      }
      expect(await read(stored.id)).toEqual(stored)
      expect(await written()).toEqual(before)
    })

    // One rule again: a save names each variant of a colour that is stored, once, with the size that it has.
    it.each<[string, (own: Variant[], ofSand: Variant, ofOther: Variant) => object[]]>([
      ['misses a variant', ([small]) => [small!]],
      ['misses a variant and brings a new one', ([small]) => [small!, variant(size.L, 'WRONG-L')]],
      ['has the same variant twice', ([small, medium]) => [small!, medium!, medium!]],
      ['has a variant twice instead of another', ([small]) => [small!, small!]],
      ['has a variant that nobody has', (own) => [...own, { id: randomUUID(), ...variant(size.L, 'WRONG-L') }]],
      ['has a variant of another colour', (own, ofSand) => [...own, { ...ofSand, sizeId: size.L }]],
      ['has a variant of another product', (own, _, ofOther) => [...own, { ...ofOther, sizeId: size.L }]],
      ['gives a variant another size', ([small, medium]) => [small!, { ...medium!, sizeId: size.L }]],
    ])('refuses a save that %s, and nothing of it stays', async (what, change) => {
      const word = what.replaceAll(/\W/g, '').slice(-20)
      const stored = await inTwoSizes(`A-${word}`)
      const other = await inTwoSizes(`B-${word}`)
      const [navy, sand] = stored.colours
      const variants = change(navy!.variants, sand!.variants[0]!, other.colours[0]!.variants[0]!)
      const answer = await save(stored.id, {
        version: stored.version,
        texts: texts({ en: { name: 'Jacket' } }),
        colours: withVariants(stored, variants),
      })

      expect(answer.statusCode).toBe(409)
      const { fields } = answer.json<{ fields: object[] }>()
      expect(fields).toContainEqual({ field: '/colours/0/variants', code: 'changed' })
      expect(await read(stored.id)).toEqual(stored)
      expect(await read(other.id)).toEqual(other)
    })

    it('refuses a size that stands twice in one colour, and one that is not in the list, each at its field', async () => {
      const stored = await inTwoSizes('SIZES')
      const [small, medium] = stored.colours[0]!.variants
      const added = [variant(size.M, 'SIZES-2'), variant(randomUUID(), 'SIZES-3')]
      const answer = await save(stored.id, { ...stored, colours: withVariants(stored, [small!, medium!, ...added]) })

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        fields: [taken('/colours/0/variants/2/sizeId'), { field: '/colours/0/variants/3/sizeId', code: 'unknown' }],
      })
      expect(await read(stored.id)).toEqual(stored)
    })

    // It is from before each variant had a price in each currency, or a currency came into the list since.
    it('shows where an old variant has no price in a currency, and asks for it at the next save', async () => {
      const stored = await inTwoSizes('OLD')
      const [small, medium] = stored.colours[0]!.variants
      await pool.query(`DELETE FROM price WHERE variant_id = $1 AND currency <> 'EUR'`, [small!.id])
      const opened = await read(stored.id)
      const [dinars, euros, pounds] = small!.prices
      const inEurosAlone = [{ ...dinars!, amount: null }, euros!, { ...pounds!, amount: null }]
      expect(opened.colours).toEqual(withVariants(stored, [{ ...small!, prices: inEurosAlone }, medium!]))

      const refused = await save(stored.id, opened)
      expect(refused.statusCode).toBe(400)
      expect(refused.json()).toMatchObject({
        fields: [0, 2].map((at) => ({ field: `/colours/0/variants/0/prices/${at}/amount`, code: 'missing' })),
      })
      expect(await read(stored.id)).toEqual(opened)

      const kept = await save(stored.id, { ...opened, colours: stored.colours })
      expect(kept.json()).toEqual({ ...stored, version: stored.version + 1 })
    })

    const euros = { currency: 'EUR', amount: 5990 }
    const inPounds = (amount: unknown) => ({ prices: pricesWith(2, { currency: 'GBP', amount }) })
    it.each<[string, object, string, string]>([
      ['no code', { code: undefined }, 'code', 'missing'],
      ['a code of nothing but spaces', { code: '  ' }, 'code', 'missing'],
      ['a space in its code', { code: 'WRONG S' }, 'code', 'not-valid'],
      ['a letter with an accent in its code', { code: 'été-s' }, 'code', 'not-valid'],
      ['a letter in its code that would become two capitals', { code: 'weiß' }, 'code', 'not-valid'],
      ['a letter of another alphabet in its code', { code: 'معطف' }, 'code', 'not-valid'],
      ['a code that is too long', { code: 'x'.repeat(41) }, 'code', 'too-long'],
      ['a price that nobody gave', inPounds(null), 'prices/2/amount', 'missing'],
      ['a price without an amount', inPounds(undefined), 'prices/2/amount', 'missing'],
      ['a part of a coin', inPounds(59.9), 'prices/2/amount', 'not-a-whole-number'],
      ['a price of 0', inPounds(0), 'prices/2/amount', 'too-small'],
      ['a price below zero', inPounds(-1), 'prices/2/amount', 'too-small'],
      ['a price that is too large for its column', inPounds(2 ** 31), 'prices/2/amount', 'too-large'],
      ['a price with more digits than a number can hold', inPounds(1e22), 'prices/2/amount', 'too-large'],
      ['a price without a currency', { prices: pricesWith(2, { amount: 5990 }) }, 'prices/2/currency', 'missing'],
      [
        'a currency that no country has',
        { prices: pricesWith(2, { ...euros, currency: 'USD' }) },
        'prices/2/currency',
        'unknown',
      ],
      ['a currency less', { prices: priceList(5990).slice(0, 2) }, 'prices', 'not-valid'],
      ['a currency twice instead of another', { prices: pricesWith(2, euros) }, 'prices', 'not-valid'],
      ['a currency twice', { prices: [...priceList(5990), euros] }, 'prices', 'not-valid'],
      ['no prices', { prices: undefined }, 'prices', 'not-valid'],
      ['no size', { sizeId: undefined }, 'sizeId', 'not-valid'],
      ['a size that is no id', { sizeId: 'L' }, 'sizeId', 'not-valid'],
      ['an id that is none', { id: 'large' }, 'id', 'not-valid'],
    ])('refuses a variant with %s, at its field', async (_, wrong, field, code) => {
      const stored = await coat()
      const variants = [variant(size.S, 'WRONG-S'), { ...variant(size.L, 'WRONG-L'), ...wrong }]
      const answer = await save(stored.id, { ...stored, colours: [{ ...colour({ en: 'Navy' }), variants }] })

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({
        type: '/problems/wrong-value',
        fields: [{ field: `/colours/0/variants/1/${field}`, code }],
      })
      expect(await read(stored.id)).toEqual(stored)
    })

    it('shows a new size at once, and a new colour with its first picture, when their product is in the shop', async () => {
      const { rows } = await pool.query<{ id: string }>(
        `SELECT product_id AS id FROM colour WHERE address = 'cap-navy'`,
      )
      const stored = await read(rows[0]!.id)
      const red = { ...colour({ en: 'Red' }), variants: [variant(size.S, 'CAP-RED-S')] }
      const added = [...stored.colours[0]!.variants, variant(size.XL, 'CAP-NAVY-XL', 6490)]
      const answer = await save(stored.id, { ...stored, colours: [...withVariants(stored, added), red] })
      expect(answer.statusCode).toBe(200)

      const shop = async () =>
        (await app.inject('/api/shop/products/cap-navy?country=fr&language=en')).json<{ otherColours: object[] }>()
      expect((await shop()).otherColours).toEqual([])
      await addPicture(app, answer.json<Product>().colours[1]!.id)
      expect(await shop()).toMatchObject({
        colour: {
          variants: [{ size: 'M' }, { size: 'XL', code: 'CAP-NAVY-XL', price: { amount: 6490, currency: 'EUR' } }],
        },
        otherColours: [{ address: 'cap-red', name: 'Red' }],
      })
    })
  })
})
