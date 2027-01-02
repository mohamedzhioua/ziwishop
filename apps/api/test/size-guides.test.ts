import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Text {
  language: Language
  name: string | null
}
interface Measurement {
  sizeId: string
  millimetres: number | null
}
interface Measure {
  id: string
  texts: Text[]
  measurements: Measurement[]
}
interface SizeGuide {
  id: string
  version: number
  texts: Text[]
  measures: Measure[]
}
interface Product {
  id: string
  version: number
  texts: object[]
  colours: object[]
  sizeGuideId: string | null
}

/** The names in all three languages, in the order of the answers. What is not given is missing. */
const names = (given: Partial<Record<Language, string>>): Text[] =>
  LANGUAGES.map((language) => ({ language, name: given[language] ?? null }))
const anId = expect.stringMatching(/^[0-9a-f-]{36}$/) as string

// What holds for every save stands in refusals.test.ts.
describe('a size guide', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  /** The ids of the shared sizes by their names. */
  let sizes: Record<string, string>

  const list = async () =>
    (await app.inject('/api/admin/ziwi/size-guides')).json<{ sizeGuides: SizeGuide[] }>().sizeGuides
  const add = (guide: object) => app.inject({ method: 'POST', url: '/api/admin/ziwi/size-guides', payload: guide })
  const save = (guide: SizeGuide, change: object = {}) =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/size-guides/${guide.id}`, payload: { ...guide, ...change } })
  /** A new measure with these cells, by the names of their sizes. */
  const measure = (name: string, cells: Record<string, number | null>) => ({
    texts: names({ en: name }),
    measurements: Object.entries(cells).map(([size, millimetres]) => ({ sizeId: sizes[size]!, millimetres })),
  })
  /** Knitwear, with the width of the chest and the length for S and M. Nobody has measured the length of M. */
  let knitwear: SizeGuide

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    // The sizes of the shared list come with the first product.
    await fillIn(app, plainProduct('Scarf'))
    const answer = (await app.inject('/api/admin/ziwi/sizes')).json<{ sizes: { id: string; name: string }[] }>()
    sizes = Object.fromEntries(answer.sizes.map(({ id, name }) => [name, id]))
  })
  beforeEach(async () => {
    const answer = await add({
      texts: names({ en: 'Knitwear', fr: 'Maille' }),
      measures: [measure('Chest', { S: 520, M: 545 }), measure('Length', { S: 680, M: null })],
    })
    expect(answer.statusCode).toBe(201)
    knitwear = answer.json()
  })
  afterAll(() => app.close())

  it('is kept whole: its names, its measures in their order, and each number in whole millimetres', async () => {
    expect(knitwear).toEqual({
      id: anId,
      version: 1,
      texts: names({ en: 'Knitwear', fr: 'Maille' }),
      measures: [
        { id: anId, ...measure('Chest', { S: 520, M: 545 }) },
        { id: anId, ...measure('Length', { S: 680, M: null }) },
      ],
    })
    const answer = await app.inject('/api/admin/ziwi/size-guides')
    expect(answer.json()).toMatchObject({ mainLanguage: 'en' })
    // The newest first.
    expect((await list())[0]).toEqual(knitwear)
  })

  it('needs nothing but its name to begin with', async () => {
    const answer = await add({ texts: names({ en: 'Trousers' }), measures: [] })

    expect(answer.statusCode).toBe(201)
    expect(answer.json()).toEqual({ id: anId, version: 1, texts: names({ en: 'Trousers' }), measures: [] })
  })

  it('takes new names, another order, a new measure and a new size, and an emptied number, in one save', async () => {
    const [chest, length] = knitwear.measures as [Measure, Measure]
    // The sizes come from the largest to the smallest. The answer has them in the order of the shared list.
    const sent = {
      texts: names({ en: 'Jumpers', ar: 'كنزات', fr: ' ' }),
      measures: [
        { ...measure('Sleeve', { XL: 660, M: 640, S: 630 }) },
        { ...length, measurements: measure('', { XL: 740, M: 700, S: null }).measurements },
        { id: chest.id, ...measure('Chest width', { XL: 620, M: 545, S: 520 }) },
      ],
    }
    const answer = await save(knitwear, sent)

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      id: knitwear.id,
      version: 2,
      texts: names({ en: 'Jumpers', ar: 'كنزات' }),
      measures: [
        { id: anId, ...measure('Sleeve', { S: 630, M: 640, XL: 660 }) },
        { ...length, measurements: measure('', { S: null, M: 700, XL: 740 }).measurements },
        { id: chest.id, ...measure('Chest width', { S: 520, M: 545, XL: 620 }) },
      ],
    })
    expect((await list())[0]).toEqual(answer.json())
  })

  it('refuses the second of two people who opened the same version, and keeps what the first one wrote', async () => {
    const answers = await savesDuring(pool, `SELECT id FROM size_guide WHERE id = '${knitwear.id}' FOR UPDATE`, [
      () => save(knitwear, { texts: names({ en: 'First' }) }),
      () => save(knitwear, { texts: names({ en: 'Second' }) }),
    ])

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409])
    const [kept, refused] = answers.toSorted((a, b) => a.statusCode - b.statusCode)
    expect(refused!.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/version', code: 'changed' }],
    })
    expect((await list())[0]).toEqual(kept!.json())
  })

  // A save carries the whole table: what is left out was forgotten, not taken away.
  it.each<[string, (measures: Measure[]) => object[], string, string]>([
    ['leaves out a measure', ([chest]) => [chest!], '/measures', 'changed'],
    ['has a measure twice', ([chest, length]) => [chest!, length!, chest!], '/measures', 'changed'],
    [
      'has a measure that is not its own',
      ([chest, length]) => [chest!, { ...length!, id: randomUUID() }],
      '/measures',
      'changed',
    ],
    [
      'leaves out a size of one measure',
      ([chest, length]) => [chest!, { ...length!, measurements: length!.measurements.slice(1) }],
      '/measures/1/measurements',
      'missing',
    ],
    [
      'leaves out a size of every measure',
      (measures) => measures.map((measure) => ({ ...measure, measurements: measure.measurements.slice(1) })),
      '/measures/0/measurements',
      'missing',
    ],
    [
      'gives a size to one measure only',
      ([chest, length]) => [
        { ...chest!, measurements: [...chest!.measurements, { sizeId: sizes.L!, millimetres: 570 }] },
        length!,
      ],
      '/measures/1/measurements',
      'missing',
    ],
    [
      'has a size twice in a measure',
      ([chest, length]) => [{ ...chest!, measurements: [...chest!.measurements, chest!.measurements[0]!] }, length!],
      '/measures/0/measurements/2/sizeId',
      'taken',
    ],
    [
      'has a size that is not in the shared list',
      (measures) =>
        measures.map((measure) => ({
          ...measure,
          measurements: [...measure.measurements, { sizeId: '01900000-0000-7000-8000-000000000000', millimetres: 1 }],
        })),
      '/measures/0/measurements/2/sizeId',
      'unknown',
    ],
  ])('is not saved when the save %s', async (_, change, field, code) => {
    const answer = await save(knitwear, { measures: change(knitwear.measures) })

    expect(answer.statusCode).toBe(409)
    const { type, fields } = answer.json<{ type: string; fields: object[] }>()
    expect(type).toBe('/problems/refused')
    expect(fields[0]).toEqual({ field, code })
    expect((await list())[0]).toEqual(knitwear)
  })

  const chest = { texts: names({ en: 'Chest' }), measurements: [] }
  const cell = (millimetres: unknown) => [
    { ...chest, measurements: [{ sizeId: '01900000-0000-7000-8000-000000000000', millimetres }] },
  ]
  const ofCell = '/measures/0/measurements/0/millimetres'
  it.each<[string, object, string, string]>([
    ['no name in the main language', { texts: names({ fr: 'Maille' }) }, '/texts/2/name', 'missing'],
    ['no text in one language', { texts: names({ en: 'Knitwear' }).slice(1) }, '/texts', 'not-valid'],
    ['no measures at all', { measures: undefined }, '/measures', 'not-valid'],
    [
      'a measure without a name in the main language',
      { measures: [{ ...chest, texts: names({ ar: 'الصدر' }) }] },
      '/measures/0/texts/2/name',
      'missing',
    ],
    ['more measures than any garment has', { measures: Array(101).fill(chest) }, '/measures', 'too-long'],
    [
      'more sizes than the shared list can have',
      { measures: [{ ...chest, measurements: Array(201).fill({ sizeId: randomUUID(), millimetres: 1 }) }] },
      '/measures/0/measurements',
      'too-long',
    ],
    ['half a millimetre', { measures: cell(545.5) }, ofCell, 'not-a-whole-number'],
    ['a number of 0', { measures: cell(0) }, ofCell, 'too-small'],
    ['a number that no column can hold', { measures: cell(2 ** 31) }, ofCell, 'too-large'],
    ['a text in place of a number', { measures: cell('54.5') }, ofCell, 'not-a-whole-number'],
    ['a cell that does not say that it is empty', { measures: cell(undefined) }, ofCell, 'missing'],
  ])('is refused with %s, a new one and a known one', async (_, change, field, code) => {
    const before = await list()
    const payload = { texts: names({ en: 'Knitwear' }), measures: [], ...change }

    for (const answer of [await add(payload), await save({ ...knitwear, ...payload })]) {
      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
    }
    expect(await list()).toEqual(before)
  })

  it('that nobody has made is not found', async () => {
    expect((await save({ ...knitwear, id: randomUUID() })).statusCode).toBe(404)
  })

  describe('of a product', () => {
    let word = 0
    /** A new product in the shop, in these sizes. The first colour has all of them but the last, the second one the last. */
    async function shown(...sizes: string[]): Promise<{ product: Product; address: string }> {
      const name = `Jumper ${(word += 1)}`
      const prices = { TND: 177_000, EUR: 5900, GBP: 4900 }
      const variant = (size: string) => ({ size, code: `JUMPER-${word}-${size}`, prices })
      const colour = (name: string, sizes: string[]) => ({ texts: { en: { name } }, variants: sizes.map(variant) })
      const colours = [colour('Navy', sizes.slice(0, -1)), colour('Sand', sizes.slice(-1))]
      await fillIn(app, plainProduct(name, { colours }))
      const { products } = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>()
      const product = (await app.inject(`/api/admin/ziwi/products/${products[0]!.id}`)).json<Product>()
      return { product, address: `jumper-${word}-navy` }
    }
    const saveProduct = (product: Product, change: object) =>
      app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${product.id}`, payload: { ...product, ...change } })
    const inShop = async (address: string, language: Language = 'en') =>
      (await app.inject(`/api/shop/ziwi/products/${address}?country=fr&language=${language}`)).json<{
        sizeGuide: object | null
        inMainLanguage: string[]
      }>()

    it('is named by a save, stays, and goes when the save says so', async () => {
      const { product } = await shown('S', 'M')
      expect(product.sizeGuideId).toBeNull()

      const named = await saveProduct(product, { sizeGuideId: knitwear.id })
      expect(named.statusCode).toBe(200)
      expect(named.json()).toEqual({ ...product, version: 2, sizeGuideId: knitwear.id })

      const none = await saveProduct(named.json(), { sizeGuideId: null })
      expect(none.json()).toEqual({ ...product, version: 3 })
    })

    it('is refused at its field when it is not there, or when the save has forgotten it', async () => {
      const { product } = await shown('S', 'M')
      const named = (await saveProduct(product, { sizeGuideId: knitwear.id })).json<Product>()

      for (const [sizeGuideId, code] of [
        [randomUUID(), 'unknown'],
        [undefined, 'missing'],
      ]) {
        const answer = await saveProduct(named, { sizeGuideId })
        expect(answer.statusCode).toBe(409)
        expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [{ field: '/sizeGuideId', code }] })
      }
      expect((await app.inject(`/api/admin/ziwi/products/${product.id}`)).json()).toEqual(named)
    })

    it('stands in the shop with the sizes that the product has there, in any of its colours', async () => {
      const guide = await add({
        texts: names({ en: 'Knitwear', fr: 'Maille' }),
        measures: [
          measure('Chest', { XS: 495, S: 520, M: 545, L: 570, XL: 620 }),
          measure('Length', { XS: 660, S: 680, M: null, L: 720, XL: 740 }),
        ],
      })
      const { product, address } = await shown('S', 'M', 'L')
      expect((await inShop(address)).sizeGuide).toBeNull()

      await saveProduct(product, { sizeGuideId: guide.json<SizeGuide>().id })
      expect((await inShop(address)).sizeGuide).toEqual({
        name: 'Knitwear',
        measures: ['Chest', 'Length'],
        sizes: [
          { size: 'S', millimetres: [520, 680] },
          { size: 'M', millimetres: [545, null] },
          { size: 'L', millimetres: [570, 720] },
        ],
      })
      expect(await inShop(address, 'fr')).toMatchObject({
        sizeGuide: { name: 'Maille', measures: ['Chest', 'Length'] },
        inMainLanguage: expect.arrayContaining(['/sizeGuide/measures/0', '/sizeGuide/measures/1']) as string[],
      })
    })

    it('leaves out a size that nobody can have in this country: no longer sold, or without a price there', async () => {
      const guide = await add({
        texts: names({ en: 'Knitwear' }),
        measures: [measure('Chest', { S: 520, M: 545, L: 570, XL: 620 })],
      })
      const { product, address } = await shown('S', 'M', 'L', 'XL')
      const [navy, sand] = product.colours as { variants: object[] }[]
      const variants = navy!.variants.map((variant, at) => ({ ...variant, forSale: at !== 1 }))
      const change = { sizeGuideId: guide.json<SizeGuide>().id, colours: [{ ...navy, variants }, sand] }
      expect((await saveProduct(product, change)).statusCode).toBe(200)
      // No save brings a size without a price. It is from before each one had a price in each currency.
      await pool.query(
        `DELETE FROM price WHERE currency = 'GBP' AND variant_id = (SELECT id FROM variant WHERE code = $1)`,
        [`JUMPER-${word}-S`],
      )

      const sizesIn = async (country: string) => {
        const answer = await app.inject(`/api/shop/ziwi/products/${address}?country=${country}&language=en`)
        const { sizeGuide } = answer.json<{ sizeGuide: { sizes: { size: string }[] } }>()
        return sizeGuide.sizes.map(({ size }) => size)
      }
      expect(await sizesIn('fr')).toEqual(['S', 'L', 'XL'])
      expect(await sizesIn('gb')).toEqual(['L', 'XL'])
    })

    it('leaves out a size and a measure without a number, and is not there when none is left', async () => {
      const cells = { S: 520, M: null, L: 570, XL: 620 }
      const guide = (
        await add({
          texts: names({ en: 'Knitwear' }),
          // Only the XL has a sleeve, and nobody sells one.
          measures: [measure('Sleeve', { S: null, M: null, L: null, XL: 660 }), measure('Chest', cells)],
        })
      ).json<SizeGuide>()
      const all = await shown('S', 'M', 'L')
      await saveProduct(all.product, { sizeGuideId: guide.id })
      expect((await inShop(all.address)).sizeGuide).toEqual({
        name: 'Knitwear',
        measures: ['Chest'],
        sizes: [
          { size: 'S', millimetres: [520] },
          { size: 'L', millimetres: [570] },
        ],
      })

      const other = await shown('XS', 'M')
      await saveProduct(other.product, { sizeGuideId: guide.id })
      expect((await inShop(other.address)).sizeGuide).toBeNull()

      const empty = (await add({ texts: names({ en: 'Empty' }), measures: [] })).json<SizeGuide>()
      const { version } = (await app.inject(`/api/admin/ziwi/products/${other.product.id}`)).json<Product>()
      await saveProduct({ ...other.product, version }, { sizeGuideId: empty.id })
      expect((await inShop(other.address)).sizeGuide).toBeNull()
    })
  })
})
