import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Text {
  language: Language
  name: string | null
  description: string | null
}
interface Colour {
  id: string
  texts: Pick<Text, 'language' | 'name'>[]
}
interface Product {
  id: string
  version: number
  texts: Text[]
  colours: Colour[]
  mainLanguage: Language
}

/** All three languages, in the order of the answers. What is not given is missing. */
const texts = (given: Partial<Record<Language, Partial<Text>>>): Text[] =>
  LANGUAGES.map((language) => ({ language, name: null, description: null, ...given[language] }))

/** The same for the names of a colour. It has no id, so it is a new one. */
const colour = (names: Partial<Record<Language, string>>) => ({
  texts: LANGUAGES.map((language) => ({ language, name: names[language] ?? null })),
})
const anId = expect.stringMatching(/^[0-9a-f-]{36}$/) as string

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
      texts: texts({ en: { name: 'Kaftan' } }),
      colours: [],
      mainLanguage: 'en',
    })
    expect(await read(kept.id)).toEqual(kept)
    const listed = { id: kept.id, texts: kept.texts, colours: [] }
    expect((await app.inject('/api/admin/products')).json()).toMatchObject({ total: 1, products: [listed] })
    expect((await app.inject('/api/shop/products?language=en')).json()).toMatchObject({ total: 0, products: [] })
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
      texts: texts({
        en: { name: 'Long coat' },
        ar: { name: 'معطف', description: 'دافئ.' },
        fr: { description: 'Chaud.\nEn laine.' },
      }),
      colours: [],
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
      expect(await read(id)).toEqual({ id, version: 2, texts: named[at], colours: [], mainLanguage: 'en' })
    }
  })

  it('keeps each of ten new products that come at the same moment', async () => {
    const named = Array.from({ length: 10 }, (_, at) => texts({ en: { name: `Scarf ${at}` } }))
    const answers = await Promise.all(named.map((texts) => add(texts)))

    expect(answers.map(({ statusCode }) => statusCode)).toEqual(named.map(() => 201))
    for (const [at, answer] of answers.entries()) {
      const { id } = answer.json<Product>()
      expect(await read(id)).toEqual({ id, version: 1, texts: named[at], colours: [], mainLanguage: 'en' })
    }
  })

  it('does not change an address with a name', async () => {
    await fillIn(app, plainProduct('Scarf'))
    const { rows } = await pool.query<{ id: string }>(
      `SELECT product_id AS id FROM colour WHERE address = 'scarf-navy'`,
    )
    const { id, version, colours } = await read(rows[0]!.id)
    const renamed = [{ ...colours[0], ...colour({ en: 'Dark blue' }) }]
    await save(id, { version, texts: texts({ en: { name: 'Shawl' } }), colours: renamed })

    const shop = await app.inject('/api/shop/products/scarf-navy?language=en')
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
          { id: anId, ...colour({ ar: 'كحلي', fr: 'Bleu marine', en: 'Navy' }) },
          { id: anId, ...colour({ en: 'Sand' }) },
        ],
      })

      const [oldNavy, oldSand] = kept.colours
      const renamed = { id: oldNavy!.id, ...colour({ ar: 'كحلي', en: 'Dark blue' }) }
      const second = await save(stored.id, { ...kept, colours: [oldSand, colour({ en: 'Black' }), renamed] })

      expect(second.statusCode).toBe(200)
      expect(second.json<Product>().colours).toEqual([oldSand, { id: anId, ...colour({ en: 'Black' }) }, renamed])
      expect(await read(stored.id)).toEqual(second.json())
    })

    it('lists a new one in the admin, without an address and without a size, and not in the shop', async () => {
      const { id, colours } = await inThreeColours()
      const listed = colours.map(({ texts }) => ({ address: null, texts, variants: [] }))
      const admin = (await app.inject('/api/admin/products')).json<{ products: { id: string; colours: unknown }[] }>()
      const shop = (await app.inject('/api/shop/products?language=en')).json<{ products: { name: string }[] }>()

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
      expect(colours.map(({ texts }) => ({ texts }))).toEqual(
        ['Sand', 'Navy', 'Black'].map((name) => colour({ en: name })),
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
      ['a language less', { texts: [frenchName, englishName] }, '/colours/2/texts', 'not-valid'],
      ['a language twice', { texts: [arabicName, englishName, englishName] }, '/colours/2/texts', 'not-valid'],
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
})
