import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { addPicture, inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Named {
  language: Language
  name: string | null
}
interface Product {
  id: string
  version: number
  texts: (Named & { description: string | null })[]
  colours: {
    id: string
    texts: Named[]
    variants: { id: string; code: string; forSale: boolean; prices: { currency: string; amount: number }[] }[]
    pictures: { id: string; texts: { language: Language; text: string | null }[] }[]
    model: { height: number; sizeId: string } | null
  }[]
  categories: string[]
  collections: string[]
  facts: {
    fit: string | null
    fabric: { fibre: string; percent: number }[]
    lining: { fibre: string; percent: number }[]
    care: { language: Language; text: string | null }[]
    origin: string | null
  }
  sizeGuideId: string | null
  stock: { variantId: string; pieces: number }[]
}

const inEachLanguage = (name: string) => LANGUAGES.map((language) => ({ language, name }))
/** The entry of one language, to be changed. */
const of = <Text extends { language: Language }>(texts: Text[], asked: Language) =>
  texts.find(({ language }) => language === asked)!

// A save writes only the parts that are not stored like this already. So each part is changed alone here: one that the save
// takes for unchanged would be lost, and nobody would be told.
describe('a save of a product in which one part alone is new', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  /** A coat with everything that a product can have. */
  let id: string
  /** What the cases below put in place of what is there. */
  let other: { size: string; guide: string; categories: string[]; collections: string[] }

  /** The pieces come in the order of the colours. Here they stand in one of their own, so a case need not turn them too. */
  const productIn = (answer: { json: <T>() => T }): Product => {
    const product = answer.json<Product>()
    return { ...product, stock: product.stock.toSorted((a, b) => (a.variantId < b.variantId ? -1 : 1)) }
  }
  const read = async () => productIn(await app.inject(`/api/admin/ziwi/products/${id}`))
  const save = (product: Product) =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${product.id}`, payload: product })
  const kept = async (product: Product) => {
    const answer = await save(product)
    expect(answer.statusCode, answer.body).toBe(200)
    return productIn(answer)
  }
  const make = async (path: string, payload: object) => {
    const answer = await app.inject({ method: 'POST', url: `/api/admin/ziwi/${path}`, payload })
    expect(answer.statusCode, answer.body).toBe(201)
    return answer.json<{ id: string }>().id
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const prices = inEachCurrency(5900)
    const colour = (name: string) => ({
      texts: { en: { name }, fr: { name: `${name} fr` } },
      variants: ['S', 'M'].map((size) => ({ size, code: `COAT-${name}-${size}`, prices })),
    })
    await fillIn(
      app,
      plainProduct('Coat', {
        texts: { en: { name: 'Coat', description: 'Warm.' }, fr: { name: 'Manteau' }, ar: { name: 'معطف' } },
        colours: [colour('Navy'), colour('Sand')],
      }),
    )
    const { products } = (await app.inject('/api/admin/ziwi/products')).json<{ products: { id: string }[] }>()
    id = products[0]!.id
    const { sizes } = (await app.inject('/api/admin/ziwi/sizes')).json<{ sizes: { id: string; name: string }[] }>()
    const [small, medium] = ['S', 'M'].map((asked) => sizes.find(({ name }) => name === asked)!.id)
    const guide = (name: string) => make('size-guides', { texts: inEachLanguage(name), measures: [] })
    const category = (name: string) => make('categories', { parentId: null, texts: inEachLanguage(name) })
    const collection = (name: string) => make('collections', { texts: inEachLanguage(name) })

    const product = await read()
    const [navy, sand] = product.colours
    await addPicture(app, navy!.id)
    const { colours } = await read()
    of(colours[0]!.pictures[0]!.texts, 'en').text = 'From the front'
    navy!.pictures = colours[0]!.pictures
    navy!.model = { height: 178, sizeId: small! }
    const facts = {
      fit: 'slim',
      fabric: [
        { fibre: 'wool', percent: 80 },
        { fibre: 'silk', percent: 20 },
      ],
      lining: [{ fibre: 'silk', percent: 100 }],
      care: LANGUAGES.map((language) => ({ language, text: `Dry clean only (${language})` })),
      origin: 'PT',
    }
    const categories = [await category('Coats'), await category('Gifts')]
    const collections = [await collection('For the rain'), await collection('Winter')]
    const sizeGuideId = await guide('Outerwear')
    await kept({ ...product, colours: [navy!, sand!], facts, categories, collections, sizeGuideId })
    other = {
      size: medium!,
      guide: await guide('Knitwear'),
      categories: [await category('New here')],
      collections: [await collection('For the snow')],
    }
  })
  afterAll(() => app.close())

  it.each<[string, (product: Product) => void]>([
    ['the name in one language', ({ texts }) => (of(texts, 'fr').name = 'Pardessus')],
    ['an emptied name', ({ texts }) => (of(texts, 'ar').name = null)],
    ['an emptied description', ({ texts }) => (of(texts, 'en').description = null)],
    ['the first description in a language', ({ texts }) => (of(texts, 'ar').description = 'دافئ.')],
    ['the order of the colours', ({ colours }) => colours.reverse()],
    ['the name of a colour in one language', ({ colours }) => (of(colours[1]!.texts, 'fr').name = 'Sable')],
    ['an emptied name of a colour', ({ colours }) => (of(colours[1]!.texts, 'fr').name = null)],
    ['a code', ({ colours }) => (colours[1]!.variants[1]!.code = 'COAT-SAND-MEDIUM')],
    ['a size that is no longer sold', ({ colours }) => (colours[1]!.variants[0]!.forSale = false)],
    ['a price', ({ colours }) => (colours[0]!.variants[1]!.prices[2]!.amount = 4999)],
    ['the order of the pictures', ({ colours }) => colours[0]!.pictures.reverse()],
    ['the text of a picture', ({ colours }) => (of(colours[0]!.pictures[1]!.texts, 'fr').text = 'De dos')],
    ['an emptied text of a picture', ({ colours }) => (of(colours[0]!.pictures[0]!.texts, 'en').text = null)],
    ['the model of another colour', ({ colours }) => (colours[1]!.model = { height: 181, sizeId: other.size })],
    ['the height of a model', ({ colours }) => (colours[0]!.model!.height = 179)],
    ['the size of a model', ({ colours }) => (colours[0]!.model!.sizeId = other.size)],
    ['no model any more', ({ colours }) => (colours[0]!.model = null)],
    ['as many categories, but one is another', (product) => (product.categories[1] = other.categories[0]!)],
    ['one category more', ({ categories }) => categories.push(other.categories[0]!)],
    ['no category any more', (product) => (product.categories = [])],
    ['as many collections, but one is another', (product) => (product.collections[1] = other.collections[0]!)],
    ['one collection more', ({ collections }) => collections.push(other.collections[0]!)],
    ['no collection any more', (product) => (product.collections = [])],
    ['the fit', ({ facts }) => (facts.fit = 'relaxed')],
    ['the shares of the fabric', ({ facts }) => ([facts.fabric[0]!.percent, facts.fabric[1]!.percent] = [70, 30])],
    ['no lining any more', ({ facts }) => (facts.lining = [])],
    ['the care in one language', ({ facts }) => (of(facts.care, 'ar').text = 'تنظيف جاف')],
    ['an emptied care', ({ facts }) => (of(facts.care, 'en').text = null)],
    ['no origin any more', ({ facts }) => (facts.origin = null)],
    ['another size guide', (product) => (product.sizeGuideId = other.guide)],
    ['no size guide any more', (product) => (product.sizeGuideId = null)],
  ])('keeps %s, leaves everything else, and takes it back', async (_, change) => {
    const before = await read()
    const sent = structuredClone(before)
    change(sent)
    expect(sent).not.toEqual(before)

    expect(await kept(sent)).toEqual({ ...sent, version: before.version + 1 })
    expect(await read()).toEqual({ ...sent, version: before.version + 1 })
    // The way back fills what was emptied, and empties what was new.
    expect(await kept({ ...before, version: before.version + 1 })).toEqual({ ...before, version: before.version + 2 })
  })

  it('raises only the version when nothing is new, in whatever order the sizes and what it is in come', async () => {
    const before = await read()
    const colours = before.colours.map((colour) => ({ ...colour, variants: colour.variants.toReversed() }))
    const [categories, collections] = [before.categories.toReversed(), before.collections.toReversed()]
    const answer = await kept({ ...before, colours, categories, collections })
    expect(answer).toEqual({ ...before, version: before.version + 1 })
  })

  it.each<[string, (product: Product) => void]>([
    ['the care', ({ facts }) => (of(facts.care, 'fr').text = 'Nettoyage à sec')],
    ['the description', ({ texts }) => (of(texts, 'fr').description = 'Chaud.')],
    ['the name of a colour', ({ colours }) => (of(colours[0]!.texts, 'fr').name = 'Marine')],
  ])('keeps %s in a language that has no row at all, as after a new language', async (_, change) => {
    await pool.query(`DELETE FROM product_text WHERE language = 'fr'`)
    await pool.query(`DELETE FROM colour_text WHERE language = 'fr'`)
    const sent = await read()
    change(sent)

    expect(await kept(sent)).toEqual({ ...sent, version: sent.version + 1 })
    expect(await read()).toEqual({ ...sent, version: sent.version + 1 })
  })

  it('leaves the collections as they are when a file brings a new price: it has no column for them', async () => {
    const before = await read()
    expect(before.collections).toHaveLength(2)
    const bringIn = async (path: string) => {
      const answer = await app.inject({
        method: 'POST',
        url: `/api/admin/ziwi/products/${path}`,
        headers: { 'content-type': 'text/csv' },
        payload: `code,price_EUR\r\n${before.colours[0]!.variants[0]!.code},61.00\r\n`,
      })
      expect(answer.statusCode, answer.body).toBe(200)
      return answer.json<{ seen: string; wrong: object[] }>()
    }
    const { seen, wrong } = await bringIn('file/look')
    expect(wrong).toEqual([])
    await bringIn(`file?seen=${seen}`)

    const after = structuredClone(before)
    after.colours[0]!.variants[0]!.prices.find(({ currency }) => currency === 'EUR')!.amount = 6100
    expect(await read()).toEqual({ ...after, version: before.version + 1 })
  })

  it('keeps the first of two saves that meet, and the second does not put back what it had opened', async () => {
    const opened = await read()
    const first = structuredClone(opened)
    first.colours.reverse()
    first.facts.origin = 'IT'
    of(first.texts, 'en').name = 'Long coat'
    const hold = `SELECT 1 FROM product WHERE id = '${id}' FOR UPDATE`

    const answers = await savesDuring(pool, hold, [() => save(first), () => save(opened)], 'ROLLBACK')
    expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 409])
    expect(answers[1]!.json()).toMatchObject({ fields: [{ field: '/version', code: 'changed' }] })
    expect(await read()).toEqual({ ...first, version: opened.version + 1 })
  })
})
