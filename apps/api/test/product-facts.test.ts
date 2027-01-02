import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { fibreCodes } from '../src/modules/catalogue/fibres.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Share {
  fibre: string
  percent: number
}
interface Product {
  id: string
  version: number
  texts: { language: Language; name: string | null; description: string | null }[]
  colours: { id: string; model: { height: number; sizeId: string } | null; texts: object[]; variants: object[] }[]
  facts: { fit: string | null; fabric: Share[]; lining: Share[]; care: object[]; origin: string | null }
}
interface Choice {
  code: string
  names: { language: Language; name: string }[]
}

/** All three languages, in the order of the answers. What is not given is missing. */
const care = (given: Partial<Record<Language, string>>) =>
  LANGUAGES.map((language) => ({ language, text: given[language] ?? null }))
const share = (fibre: string, percent: number) => ({ fibre, percent })
/** One share more than there are fibres. */
const tooMany = Array.from({ length: fibreCodes.length + 1 }, () => share('wool', 1))
const none = { fit: null, fabric: [], lining: [], care: care({}), origin: null }

describe('the facts of a product', { tags: ['database'] }, () => {
  const { url } = useDatabase()
  let app: NestFastifyApplication
  let sizes: { id: string; name: string }[]

  const read = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
  const save = (sent: Product, change: object = {}) =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${sent.id}`, payload: { ...sent, ...change } })
  /** A product in the shop, in navy and size M, as the admin opens it. Its address is `<name>-navy`. */
  async function shown(name: string) {
    await fillIn(app, plainProduct(name))
    const { products } = (await app.inject('/api/admin/ziwi/products?size=1')).json<{ products: { id: string }[] }>()
    return await read(products[0]!.id)
  }
  const inShop = async (address: string, language: Language) =>
    (await app.inject(`/api/shop/ziwi/products/${address}?country=fr&language=${language}`)).json<object>()

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    await shown('First')
    sizes = (await app.inject('/api/admin/ziwi/sizes')).json<{ sizes: typeof sizes }>().sizes
  })
  afterAll(() => app.close())

  it('may all be missing, also in the shop', async () => {
    const product = await shown('Bare')

    expect(product.facts).toEqual(none)
    expect(product.colours[0]!.model).toBeNull()
    expect(await inShop('bare-navy', 'fr')).toMatchObject({
      facts: { fit: null, fabric: [], lining: [], care: null, origin: null },
      colour: { model: null },
    })
  })

  it('are kept in the save of the product. The shop gets their words in its language, the biggest share first', async () => {
    const opened = await shown('Coat')
    const medium = sizes.find(({ name }) => name === 'M')!
    const facts = {
      fit: 'relaxed',
      fabric: [share('polyamide', 20), share('wool', 80)],
      lining: [share('viscose', 100)],
      care: care({ ar: ' تنظيف جاف. ', en: 'Dry clean only.' }),
      origin: 'PT',
    }
    const model = { height: 178, sizeId: medium.id }
    const saved = await save(opened, { facts, colours: [{ ...opened.colours[0], model }] })

    expect(saved.statusCode).toBe(200)
    const kept = saved.json<Product>()
    expect(kept).toMatchObject({
      version: opened.version + 1,
      facts: { ...facts, fabric: facts.fabric.toReversed(), care: care({ ar: 'تنظيف جاف.', en: 'Dry clean only.' }) },
      colours: [{ model }],
    })
    expect(await read(opened.id)).toEqual(kept)

    const words = (fabric: string[], lining: string, care: string, origin: string) => ({
      facts: {
        fit: 'relaxed',
        fabric: [
          { name: fabric[0], percent: 80 },
          { name: fabric[1], percent: 20 },
        ],
        lining: [{ name: lining, percent: 100 }],
        care,
        origin,
      },
      colour: { model: { height: 178, size: 'M' } },
    })
    const arabic = words(['صوف', 'بولياميد'], 'فسكوز', 'تنظيف جاف.', 'البرتغال')
    expect(await inShop('coat-navy', 'ar')).toMatchObject({
      ...arabic,
      inMainLanguage: ['/name', '/colour/name', '/colour/pictures/0/text'],
    })
    expect(await inShop('coat-navy', 'en')).toMatchObject(
      words(['wool', 'polyamide'], 'viscose', 'Dry clean only.', 'Portugal'),
    )
    // The care is missing in French, so it comes in the main language, and the answer says so.
    expect(await inShop('coat-navy', 'fr')).toMatchObject({
      ...words(['laine', 'polyamide'], 'viscose', 'Dry clean only.', 'Portugal'),
      inMainLanguage: ['/name', '/colour/name', '/colour/pictures/0/text', '/facts/care'],
    })
  })

  it('are taken away by a save that says so, and never by one that does not speak of them', async () => {
    const opened = await shown('Cape')
    const facts = { ...none, fabric: [share('silk', 100)], care: care({ fr: 'Laver à la main.' }) }
    const model = { height: 180, sizeId: sizes[0]!.id }
    const kept = (await save(opened, { facts, colours: [{ ...opened.colours[0], model }] })).json<Product>()

    const forgotten = await save(kept, {
      facts: undefined,
      colours: [{ ...kept.colours[0], model: undefined }],
    })
    expect(forgotten.statusCode).toBe(409)
    expect(forgotten.json()).toMatchObject({
      fields: [
        { field: '/facts', code: 'missing' },
        { field: '/colours/0/model', code: 'missing' },
      ],
    })
    expect(await read(opened.id)).toEqual(kept)

    const emptied = await save(kept, { facts: none, colours: [{ ...kept.colours[0], model: null }] })
    expect(emptied.statusCode).toBe(200)
    expect(emptied.json()).toMatchObject({ facts: none, colours: [{ model: null }] })
    // Nothing is stored any more, so nothing can be forgotten.
    expect((await save(emptied.json<Product>(), { facts: undefined })).statusCode).toBe(200)
  })

  it.each([
    [
      'shares that make less than 100',
      { fabric: [share('wool', 80), share('silk', 19)] },
      '/fabric',
      'not-100-percent',
    ],
    [
      'shares that make more than 100',
      { lining: [share('wool', 80), share('silk', 21)] },
      '/lining',
      'not-100-percent',
    ],
    ['a fibre twice', { fabric: [share('wool', 50), share('wool', 50)] }, '/fabric/1/fibre', 'taken'],
    ['a fibre that nobody knows', { fabric: [share('wol', 100)] }, '/fabric/0/fibre', 'unknown'],
    ['a share without a fibre', { fabric: [share('', 100)] }, '/fabric/0/fibre', 'missing'],
    ['a share of nothing', { fabric: [share('wool', 100), share('silk', 0)] }, '/fabric/1/percent', 'too-small'],
    ['a share above 100', { fabric: [share('wool', 101)] }, '/fabric/0/percent', 'too-large'],
    ['a share that is no whole number', { fabric: [share('wool', 99.5)] }, '/fabric/0/percent', 'not-a-whole-number'],
    ['a share without a number', { fabric: [{ fibre: 'wool', percent: null }] }, '/fabric/0/percent', 'missing'],
    ['more fibres than there are', { fabric: tooMany }, '/fabric', 'too-long'],
    ['more fibres than there are in the lining', { lining: tooMany }, '/lining', 'too-long'],
    ['another fit', { fit: 'tight' }, '/fit', 'unknown'],
    ['letters that are no country', { origin: 'EU' }, '/origin', 'unknown'],
    ['a care that is too long', { care: care({ ar: 'x'.repeat(1_001) }) }, '/care/0/text', 'too-long'],
    ['the care without one language', { care: care({}).slice(1) }, '/care', 'not-valid'],
    ['no word about the fit', { fit: undefined }, '/fit', 'missing'],
    ['no word about the lining', { lining: undefined }, '/lining', 'missing'],
    ['no word about the origin', { origin: undefined }, '/origin', 'missing'],
  ])('refuses %s', async (_, wrong, field, code) => {
    const { products } = (await app.inject('/api/admin/ziwi/products?size=1')).json<{ products: { id: string }[] }>()
    const opened = await read(products[0]!.id)
    const answer = await save(opened, { facts: { ...none, ...wrong } })

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field: `/facts${field}`, code }] })
    expect(await read(opened.id)).toEqual(opened)
  })

  it.each([
    ['without a height', { height: null }, 400, 'height', 'missing'],
    ['that is written in metres', { height: 2 }, 400, 'height', 'too-small'],
    ['in half centimetres', { height: 178.5 }, 400, 'height', 'not-a-whole-number'],
    ['without a size', { sizeId: null }, 400, 'sizeId', 'missing'],
    ['in a size that is not in the list', { sizeId: '01900000-0000-7000-8000-000000000000' }, 409, 'sizeId', 'unknown'],
  ])('refuses a model %s', async (_, wrong, status, field, code) => {
    const { products } = (await app.inject('/api/admin/ziwi/products?size=1')).json<{ products: { id: string }[] }>()
    const opened = await read(products[0]!.id)
    const model = { height: 178, sizeId: sizes[0]!.id, ...wrong }
    const answer = await save(opened, { colours: [{ ...opened.colours[0], model }] })

    expect(answer.statusCode).toBe(status)
    expect(answer.json()).toMatchObject({ fields: [{ field: `/colours/0/model/${field}`, code }] })
    expect(await read(opened.id)).toEqual(opened)
  })

  it('come from two closed lists, each entry with a name in every language', async () => {
    const answer = await app.inject('/api/admin/ziwi/facts')

    expect(answer.statusCode).toBe(200)
    const { fibres, countries } = answer.json<{ fibres: Choice[]; countries: Choice[] }>()
    const nameOf = (list: Choice[], code: string) =>
      list.find((choice) => choice.code === code)?.names.map(({ name }) => name)
    expect(nameOf(fibres, 'linen')).toEqual(['كتان', 'lin', 'linen'])
    expect(nameOf(countries, 'TN')).toEqual(['تونس', 'Tunisie', 'Tunisia'])
    // Yugoslavia is gone, and the European Union is no country.
    for (const code of ['YU', 'EU', 'UN', 'ZZ']) expect(nameOf(countries, code)).toBeUndefined()
    for (const list of [fibres, countries]) {
      for (const at of LANGUAGES.keys()) {
        const names = list.map(({ names }) => names[at]!.name)
        expect(names.every((name) => name.trim() !== '')).toBe(true)
        expect(new Set(names).size).toBe(names.length)
      }
    }
  })
})
