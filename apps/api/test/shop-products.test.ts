import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { CatalogueService } from '../src/modules/catalogue/catalogue.service.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

const eur = (amount: number) => ({ amount, currency: 'EUR' })
const aPath = expect.stringMatching(/^\/api\/shop\/ziwi\/pictures\/[0-9a-f-]{36}$/) as string

describe('the products of the shop', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    await fillIn(app, {
      texts: {
        en: { name: 'Merino crew-neck', description: 'Fine knit.' },
        fr: { name: 'Pull en mérinos', description: '' },
        ar: { description: 'حياكة ناعمة.' },
      },
      colours: [
        {
          texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } },
          variants: [
            { size: 'L', code: 'CREW-NAVY-L', prices: inEachCurrency(5900) },
            { size: 'S', code: 'CREW-NAVY-S', prices: inEachCurrency(6400) },
          ],
        },
        {
          texts: { en: { name: 'Sand' }, fr: { name: '  ' } },
          variants: [{ size: 'S', code: 'CREW-SAND-S', prices: inEachCurrency(5500) }],
        },
      ],
    })
    await fillIn(app, plainProduct('Kaftan قفطان'))
  })
  afterAll(() => app.close())

  const ask = (path: string) => app.inject(`/api/shop/ziwi/products${path}`)

  it('gives one colour in full, its sizes from small to large, and the other colours by name', async () => {
    const answer = await ask('/merino-crew-neck-navy?country=fr&language=en')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
      name: 'Merino crew-neck',
      description: 'Fine knit.',
      colour: {
        address: 'merino-crew-neck-navy',
        name: 'Navy',
        pictures: [{ path: aPath, width: 800, height: 1000, text: 'Merino crew-neck – Navy' }],
        lowestPrice: eur(5900),
        samePrice: false,
        variants: [
          { size: 'S', code: 'CREW-NAVY-S', price: eur(6400), soldOut: true, fewLeft: false },
          { size: 'L', code: 'CREW-NAVY-L', price: eur(5900), soldOut: true, fewLeft: false },
        ],
        model: null,
      },
      facts: { fit: null, fabric: [], lining: [], care: null, origin: null },
      otherColours: [{ address: 'merino-crew-neck-sand', name: 'Sand' }],
      sizeGuide: null,
      delivery: null,
      returnRule: null,
      noCheckout: ['no-delivery', 'no-way-to-pay'],
      mainLanguage: 'en',
      inMainLanguage: [],
    })
  })

  it('gives each colour of a product the same id, in every country and language, and another product another one', async () => {
    const idAt = async (path: string) => (await ask(path)).json<{ id: string }>().id
    const id = await idAt('/merino-crew-neck-navy?country=fr&language=en')

    expect(await idAt('/merino-crew-neck-sand?country=tn&language=ar')).toBe(id)
    expect(await idAt(`/${encodeURIComponent('kaftan-قفطان-navy')}?country=fr&language=en`)).not.toBe(id)
  })

  it('takes a missing text from the main language, field by field, and names the field', async () => {
    const french = (await ask('/merino-crew-neck-navy?country=fr&language=fr')).json<Record<string, unknown>>()
    const arabic = (await ask('/merino-crew-neck-navy?country=fr&language=ar')).json<Record<string, unknown>>()

    expect(french).toMatchObject({ name: 'Pull en mérinos', description: 'Fine knit.', colour: { name: 'Marine' } })
    expect(french.inMainLanguage).toEqual(['/description', '/otherColours/0/name'])
    expect(arabic).toMatchObject({ name: 'Merino crew-neck', description: 'حياكة ناعمة.', colour: { name: 'Navy' } })
    expect(arabic.inMainLanguage).toEqual(['/name', '/colour/name', '/colour/pictures/0/text', '/otherColours/0/name'])
  })

  it('finds a product at an address with letters of another alphabet', async () => {
    const answer = await ask(`/${encodeURIComponent('kaftan-قفطان-navy')}?country=fr&language=ar`)

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toMatchObject({ colour: { address: 'kaftan-قفطان-navy', samePrice: true } })
  })

  it('lists the newest product first, each colour with its address and its lowest price', async () => {
    const answer = await ask('?country=fr&language=fr')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      page: 1,
      size: 24,
      total: 2,
      products: [
        {
          name: 'Kaftan قفطان',
          label: 'sold-out',
          picture: { path: aPath, width: 800, height: 1000, text: 'Kaftan قفطان – Navy' },
          colours: [{ address: 'kaftan-قفطان-navy', name: 'Navy', lowestPrice: eur(5900), samePrice: true }],
          sizes: [{ size: 'M', code: 'KAFTAN-NAVY-M', price: null, soldOut: true }],
        },
        {
          name: 'Pull en mérinos',
          label: 'sold-out',
          picture: { path: aPath, width: 800, height: 1000, text: 'Pull en mérinos – Marine' },
          colours: [
            { address: 'merino-crew-neck-navy', name: 'Marine', lowestPrice: eur(5900), samePrice: false },
            { address: 'merino-crew-neck-sand', name: 'Sand', lowestPrice: eur(5500), samePrice: true },
          ],
          sizes: [
            { size: 'S', code: 'CREW-NAVY-S', price: eur(6400), soldOut: true },
            { size: 'L', code: 'CREW-NAVY-L', price: null, soldOut: true },
          ],
        },
      ],
      mainLanguage: 'en',
      // The names stand in for the text of a picture. One of them is in French at the second product.
      inMainLanguage: [
        '/products/0/name',
        '/products/0/colours/0/name',
        '/products/0/picture/text',
        '/products/1/colours/1/name',
      ],
    })
  })

  it('cuts the list into pages', async () => {
    const second = await ask('?country=fr&language=en&page=2&size=1')
    const third = await ask('?country=fr&language=en&page=3&size=1')

    expect(second.json()).toMatchObject({ page: 2, size: 1, total: 2, products: [{ name: 'Merino crew-neck' }] })
    expect(third.json()).toMatchObject({ page: 3, total: 2, products: [] })
  })

  it.each(['merino-crew-neck', '%00', 'navy%2Fblue'])(
    'answers 404 for %s, an address that no colour has',
    async (address) => {
      const answer = await ask(`/${address}?country=fr&language=en`)

      expect(answer.statusCode).toBe(404)
      expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
      expect(answer.json()).toMatchObject({ type: 'about:blank', status: 404 })
    },
  )

  it('finds a product with a long name, and answers 414 for an address longer than any product has', async () => {
    await fillIn(app, plainProduct('قميص قطني طويل '.repeat(12).trim()))
    const { rows } = await database.pool.query<{ address: string }>(
      'SELECT address FROM colour ORDER BY id DESC LIMIT 1',
    )

    expect((await ask(`/${encodeURIComponent(rows[0]!.address)}?country=fr&language=en`)).statusCode).toBe(200)
    const tooLong = await ask(`/${'x'.repeat(101)}?country=fr&language=en`)
    expect(tooLong.statusCode).toBe(414)
    expect(tooLong.headers['content-type']).toMatch(/^application\/problem\+json/)
  })

  it('shows no colour without an address, although it has a price: not on a page, and not in the list', async () => {
    const colour = (name: string) => ({
      texts: { en: { name } },
      variants: [{ size: 'M', code: `CAPE-${name}`, prices: inEachCurrency(5900) }],
    })
    await fillIn(app, plainProduct('Cape', { colours: [colour('Navy'), colour('Sand')] }))
    const takeAddress = (address: string) =>
      database.pool.query('UPDATE colour SET address = NULL WHERE address = $1', [address])
    const list = async () =>
      (await ask('?country=fr&language=en&size=1')).json<{ total: number; products: unknown[] }>()
    const { total, products } = await list()
    expect(products).toMatchObject([{ colours: [{ address: 'cape-navy' }, { address: 'cape-sand' }] }])

    await takeAddress('cape-sand')
    expect((await ask('/cape-navy?country=fr&language=en')).json()).toMatchObject({
      colour: { name: 'Navy' },
      otherColours: [],
    })
    expect(await list()).toMatchObject({ total, products: [{ name: 'Cape', colours: [{ address: 'cape-navy' }] }] })

    // Without any address the whole product goes, and the page of the list is filled with the next one.
    await takeAddress('cape-navy')
    expect((await ask('/cape-navy?country=fr&language=en')).statusCode).toBe(404)
    const without = await list()
    expect(without).toMatchObject({ total: total - 1, products: [{}] })
    expect(without.products).not.toMatchObject([{ name: 'Cape' }])
  })

  it.each([
    {
      path: '',
      fields: [
        { field: 'country', code: 'missing' },
        { field: 'language', code: 'missing' },
      ],
    },
    { path: '?country=fr&language=de', fields: [{ field: 'language', code: 'unknown' }] },
    { path: '?country=de&language=en', fields: [{ field: 'country', code: 'unknown' }] },
    { path: '?country=FR&language=en', fields: [{ field: 'country', code: 'unknown' }] },
    { path: '/merino-crew-neck-navy?country=fr', fields: [{ field: 'language', code: 'missing' }] },
    { path: '/merino-crew-neck-navy?language=en', fields: [{ field: 'country', code: 'missing' }] },
    { path: '?country=fr&language=en&page=0', fields: [{ field: 'page', code: 'too-small' }] },
    { path: '?country=fr&language=en&page=1.5', fields: [{ field: 'page', code: 'not-a-whole-number' }] },
    {
      path: '?country=fr&language=de&page=two&size=101',
      fields: [
        { field: 'language', code: 'unknown' },
        { field: 'page', code: 'not-a-whole-number' },
        { field: 'size', code: 'too-large' },
      ],
    },
  ])('answers 400 and names each wrong parameter: "$path"', async ({ path, fields }) => {
    const answer = await ask(path)

    expect(answer.statusCode).toBe(400)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', title: 'Bad Request', status: 400, fields })
  })
})

// On a database of its own: the tests above count the products of theirs.
describe('the shop of each country', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    const colour = (name: string, ...sizes: string[]) => ({
      texts: { en: { name } },
      variants: sizes.map((size) => ({
        size,
        code: `COAT-${name}-${size}`,
        prices: { TND: 199_000, EUR: 5900, GBP: 5200 },
      })),
    })
    await fillIn(app, plainProduct('Cap'))
    await fillIn(app, plainProduct('Coat', { colours: [colour('Navy', 'S', 'M'), colour('Sand', 'S')] }))
    // No save brings such a variant. It is from before each one had a price in each currency.
    await database.pool.query(
      `DELETE FROM price WHERE currency = 'GBP' AND variant_id IN (SELECT id FROM variant WHERE code <> 'COAT-NAVY-M')`,
    )
  })
  afterAll(() => app.close())

  const ask = (path: string) => app.inject(`/api/shop/ziwi/products${path}`)

  it.each([
    { country: 'tn', price: { amount: 199_000, currency: 'TND' } },
    { country: 'fr', price: eur(5900) },
    { country: 'gb', price: { amount: 5200, currency: 'GBP' } },
  ])(
    'shows each price in the currency of $country, on the page of a product and in the list',
    async ({ country, price }) => {
      const one = (await ask(`/coat-navy?country=${country}&language=en`)).json<{ colour: { variants: object[] } }>()
      expect(one.colour).toMatchObject({ lowestPrice: price })
      for (const variant of one.colour.variants) expect(variant).toMatchObject({ price })

      const list = (await ask(`?country=${country}&language=en&size=1`)).json<{ products: { colours: object[] }[] }>()
      expect(list.products[0]?.colours[0]).toMatchObject({ address: 'coat-navy', lowestPrice: price })
    },
  )

  it('leaves out what has no price in its currency: a size, a colour and a product, which the other countries still show', async () => {
    const sizes = async (country: string) => {
      const answer = await ask(`/coat-navy?country=${country}&language=en`)
      const { colour, otherColours } = answer.json<{
        colour: { variants: { size: string }[] }
        otherColours: object[]
      }>()
      return [colour.variants.map(({ size }) => size), otherColours.length]
    }
    expect(await sizes('fr')).toEqual([['S', 'M'], 1])
    expect(await sizes('gb')).toEqual([['M'], 0])

    const statuses = async (country: string) =>
      Promise.all(
        ['coat-navy', 'coat-sand', 'cap-navy'].map(
          async (address) => (await ask(`/${address}?country=${country}&language=en`)).statusCode,
        ),
      )
    expect(await statuses('fr')).toEqual([200, 200, 200])
    expect(await statuses('gb')).toEqual([200, 404, 404])

    const list = async (country: string) => (await ask(`?country=${country}&language=en`)).json<object>()
    expect(await list('fr')).toMatchObject({
      total: 2,
      products: [{ name: 'Coat', colours: [{}, {}] }, { name: 'Cap' }],
    })
    expect(await list('gb')).toMatchObject({ total: 1, products: [{ name: 'Coat', colours: [{ name: 'Navy' }] }] })
  })
})

const ALL = ['tn', 'fr', 'gb']

interface Size {
  forSale?: false
  currencies?: string[]
  fromTomorrow?: true
}
/** What it says of a size is about its size M. */
interface Colour extends Size {
  sold: string[]
  address?: false
  picture?: false
  large?: Size
}
interface Way {
  what: string
  isShown?: boolean
  firstShown?: boolean
  /** The countries that sell each of its colours. */
  colours: Colour[]
}

/**
 * A product of the shop, and one for each thing that keeps a product or a colour out of it. When the shop asks for one thing
 * more, it gets its line here: then the cut of the lists and `isInShop` of the service cannot say two things.
 */
const WAYS: Way[] = [
  { what: 'in the shop, in two colours', colours: [{ sold: ALL }, { sold: ALL }] },
  { what: 'hidden', isShown: false, colours: [{ sold: [] }, { sold: [] }] },
  { what: 'never shown', isShown: false, firstShown: false, colours: [{ sold: [], address: false }] },
  { what: 'no colour', colours: [] },
  { what: 'no size for sale', colours: [{ sold: [], forSale: false }] },
  { what: 'one colour without a size for sale', colours: [{ sold: [], forSale: false }, { sold: ALL }] },
  {
    what: 'two colours that each miss another thing',
    colours: [
      { sold: [], forSale: false },
      { sold: [], address: false },
    ],
  },
  { what: 'no picture', colours: [{ sold: [], picture: false }] },
  { what: 'one colour without a picture', colours: [{ sold: ALL }, { sold: [], picture: false }] },
  { what: 'no price', colours: [{ sold: [], currencies: [] }] },
  { what: 'a price from tomorrow on', colours: [{ sold: [], fromTomorrow: true }] },
  { what: 'a price in pounds alone', colours: [{ sold: ['gb'], currencies: ['GBP'] }] },
  {
    what: 'one size for sale without a price, another with a price and not for sale',
    colours: [{ sold: [], currencies: [], large: { forSale: false } }],
  },
]
const ROUNDS = 35

// On a database of its own, with more products than one page takes. The ways take turns, so on every page of the shop those
// that it does not show stand between the others.
describe('a list with many products', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  const products = Array.from({ length: ROUNDS * WAYS.length }, (_, n) => {
    const { isShown = true, firstShown = true, colours } = WAYS[n % WAYS.length]!
    return {
      n,
      name: `Garment ${n}`,
      isShown,
      // Not in the order in which they are written, and some at the same moment.
      firstShownAt: firstShown ? new Date(Date.UTC(2026, 0, 1 + ((n * 7) % 90))) : null,
      colours: colours.map(({ sold, address = true, picture = true, large, ...medium }, at) => ({
        sold,
        address: address ? `garment-${n}-${at}` : null,
        picture,
        variants: Object.entries({ M: medium, ...(large && { L: large }) }).map(([size, variant]) => ({
          size,
          code: `GARMENT-${n}-${at}-${size}`,
          forSale: true,
          currencies: ['TND', 'EUR', 'GBP'],
          ...variant,
        })),
      })),
    }
  })
  /** What a country sells, the one that was first shown last at the top, and of two the one that was written last. */
  const soldIn = (country: string) =>
    products
      .filter(({ colours }) => colours.some(({ sold }) => sold.includes(country)))
      .toSorted((a, b) => b.firstShownAt!.getTime() - a.firstShownAt!.getTime() || b.n - a.n)
      .map(({ name }) => name)

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    // One statement for all: through the form this takes minutes.
    await database.pool.query(
      `WITH sent AS (SELECT * FROM jsonb_to_recordset($1::jsonb)
              AS p (n int, name text, "isShown" boolean, "firstShownAt" timestamptz, colours jsonb)),
            p AS MATERIALIZED (SELECT uuidv7() AS id, sent.* FROM (SELECT * FROM sent ORDER BY n) sent),
            c AS MATERIALIZED (SELECT uuidv7() AS id, p.id AS product_id, c.* FROM p,
              jsonb_to_recordset(p.colours) AS c (address text, picture boolean, variants jsonb)),
            v AS MATERIALIZED (SELECT uuidv7() AS id, c.id AS colour_id, v.* FROM c,
              jsonb_to_recordset(c.variants)
              AS v (size text, code text, "forSale" boolean, currencies text[], "fromTomorrow" boolean)),
            s AS (INSERT INTO size (name, place) VALUES ('M', 1), ('L', 2) RETURNING id, name),
            ip AS (INSERT INTO product (id, is_shown, first_shown_at) SELECT id, "isShown", "firstShownAt" FROM p),
            ipt AS (INSERT INTO product_text (product_id, language, name) SELECT id, 'en', name FROM p),
            ic AS (INSERT INTO colour (id, product_id, address) SELECT id, product_id, address FROM c),
            ict AS (INSERT INTO colour_text (colour_id, language, name) SELECT id, 'en', 'Navy' FROM c),
            icp AS (INSERT INTO picture (colour_id, place, width, height) SELECT id, 1, 800, 1000 FROM c WHERE picture),
            iv AS (INSERT INTO variant (id, colour_id, size_id, code, for_sale)
              SELECT v.id, v.colour_id, s.id, v.code, v."forSale" FROM v JOIN s ON s.name = v.size)
       INSERT INTO price (variant_id, currency, amount, holds_from)
         SELECT id, currency, 5900, now() + CASE WHEN "fromTomorrow" THEN 1 ELSE -1 END * interval '1 day'
         FROM v, unnest(currencies) currency`,
      [JSON.stringify(products)],
    )
  })
  afterAll(() => app.close())

  /** Every page of a list, until one is empty: how many it says there are in all, and the names on each. */
  const pagesOf = async <Product>(path: string, nameOf: (product: Product) => string) => {
    const pages: string[][] = []
    const totals = new Set<number>()
    for (let page = 1; pages.at(-1)?.length !== 0; page += 1) {
      const answer = await app.inject(`${path}page=${page}`)
      expect(answer.statusCode).toBe(200)
      const list = answer.json<{ total: number; products: Product[] }>()
      totals.add(list.total)
      pages.push(list.products.map(nameOf))
    }
    return { totals: [...totals], pages: pages.slice(0, -1) }
  }

  it.each(ALL)(
    'fills each page of the shop of %s with 24, whatever is not in it, and names each product once',
    async (country) => {
      const path = `/api/shop/ziwi/products?country=${country}&language=en&`
      const { totals, pages } = await pagesOf(path, ({ name }: { name: string }) => name)

      const sold = soldIn(country)
      expect(pages.flat()).toEqual(sold)
      expect(pages.map(({ length }) => length)).toEqual([...pages.slice(1).map(() => 24), sold.length % 24 || 24])
      expect(totals).toEqual([sold.length])
      expect(pages.length).toBeGreaterThan(2)
    },
  )

  it('cuts a category in the same way', async () => {
    // The products of every second round. The category stands under another one, and the products are in both.
    await database.pool.query(
      `WITH above AS (INSERT INTO category (address, place) VALUES ('women', 1) RETURNING id),
            below AS (INSERT INTO category (address, place, parent_id) SELECT 'women-shirts', 1, id FROM above RETURNING id),
            names AS (INSERT INTO category_text (category_id, language, name)
              SELECT id, 'en', 'Women' FROM (TABLE above UNION ALL TABLE below) category)
       INSERT INTO product_in_category (product_id, category_id)
         SELECT product_id, category.id FROM product_text, (TABLE above UNION ALL TABLE below) category
         WHERE substring(name FROM '[0-9]+')::int / ${WAYS.length} % 2 = 0`,
    )
    const inIt = (country: string) =>
      soldIn(country).filter((name) => Math.floor(Number(name.split(' ')[1]) / WAYS.length) % 2 === 0)
    const path = '/api/shop/ziwi/categories/women?country=fr&language=en&'
    const { totals, pages } = await pagesOf(path, ({ name }: { name: string }) => name)

    expect(totals).toEqual([inIt('fr').length])
    expect(pages).toEqual(pages.map((_, at) => inIt('fr').slice(at * 24, (at + 1) * 24)))
    expect(pages.flat()).toEqual(inIt('fr'))
    expect(pages.length).toBeGreaterThan(1)
    // The list for search engines names as many pages as there are, for a product that is in both once.
    const { categories } = (await app.inject('/api/shop/ziwi/addresses')).json<{ categories: object[] }>()
    const lists = ALL.map((country) => ({ country, pages: Math.ceil(inIt(country).length / 24) }))
    expect(categories).toEqual(['women', 'women-shirts'].map((address) => ({ address, lists })))
  })

  it('cuts a collection in the same way', async () => {
    // The products of every third round.
    await database.pool.query(
      `WITH one AS (INSERT INTO collection (address, place) VALUES ('gifts', 1) RETURNING id),
            names AS (INSERT INTO collection_text (collection_id, language, name) SELECT id, 'en', 'Gifts' FROM one)
       INSERT INTO product_in_collection (product_id, collection_id)
         SELECT product_id, one.id FROM product_text, one
         WHERE substring(name FROM '[0-9]+')::int / ${WAYS.length} % 3 = 0`,
    )
    const inIt = (country: string) =>
      soldIn(country).filter((name) => Math.floor(Number(name.split(' ')[1]) / WAYS.length) % 3 === 0)
    const path = '/api/shop/ziwi/collections/gifts?country=fr&language=en&'
    const { totals, pages } = await pagesOf(path, ({ name }: { name: string }) => name)

    expect(totals).toEqual([inIt('fr').length])
    expect(pages).toEqual(pages.map((_, at) => inIt('fr').slice(at * 24, (at + 1) * 24)))
    expect(pages.flat()).toEqual(inIt('fr'))
    expect(pages.length).toBeGreaterThan(1)
    const { collections } = (await app.inject('/api/shop/ziwi/addresses')).json<{ collections: object[] }>()
    const lists = ALL.map((country) => ({ country, pages: Math.ceil(inIt(country).length / 24) }))
    expect(collections).toEqual([{ address: 'gifts', lists }])
  })

  it('names every colour of the shop once at /api/shop/ziwi/addresses, with the countries that sell it, and no other', async () => {
    const answer = await app.inject('/api/shop/ziwi/addresses')

    expect(answer.statusCode).toBe(200)
    const { colours } = answer.json<{ colours: { address: string; countries: string[] }[] }>()
    const wanted = products.flatMap(({ colours }) =>
      colours.filter(({ sold }) => sold.length > 0).map(({ address, sold }) => ({ address, countries: sold })),
    )
    const byAddress = (a: { address: string | null }, b: { address: string | null }) =>
      a.address! < b.address! ? -1 : 1
    expect(colours.toSorted(byAddress)).toEqual(wanted.toSorted(byAddress))
    expect(colours.length).toBeGreaterThan(100)
  })

  it('goes through the shop once for all who ask for the addresses at the same time, and again for the next', async () => {
    const reads = vi.spyOn(app.get(CatalogueService), 'shopAddresses')
    const ask = () => app.inject('/api/shop/ziwi/addresses')
    const answers = await Promise.all(Array.from({ length: 9 }, ask))
    expect(reads).toHaveBeenCalledTimes(1)
    expect(new Set(answers.map(({ statusCode, body }) => `${statusCode} ${body}`)).size).toBe(1)

    // One that fails is told to those who wait for it, and to nobody after them.
    reads.mockRejectedValueOnce(new Error('The connection broke.'))
    expect((await ask()).statusCode).toBe(500)
    expect((await ask()).body).toBe(answers[0]!.body)
    expect(reads).toHaveBeenCalledTimes(3)
    reads.mockRestore()
  })

  it('says the same on the page of each colour as in the lists', async () => {
    const colours = products.slice(0, WAYS.length).flatMap(({ colours }) => colours.filter(({ address }) => address))
    for (const { address, sold } of colours) {
      for (const country of ALL) {
        const { statusCode } = await app.inject(`/api/shop/ziwi/products/${address}?country=${country}&language=en`)
        expect([address, country, statusCode]).toEqual([address, country, sold.includes(country) ? 200 : 404])
      }
    }
  })

  it('gives the admin every product, the newest first and each once', async () => {
    const nameOf = ({ texts }: { texts: { name: string | null }[] }) => texts.at(-1)!.name!
    const { totals, pages } = await pagesOf('/api/admin/ziwi/products?', nameOf)

    expect(pages.flat()).toEqual(products.map(({ name }) => name).toReversed())
    expect(pages.slice(0, -1).every(({ length }) => length === 24)).toBe(true)
    expect(totals).toEqual([products.length])
  })

  it.each(['/api/shop/ziwi/products?country=fr&language=en&', '/api/admin/ziwi/products?'])(
    'has an empty page behind the last one, however far: %s',
    async (path) => {
      const answer = await app.inject(`${path}size=100&page=${Number.MAX_SAFE_INTEGER}`)

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toMatchObject({ products: [] })
    },
  )
})
