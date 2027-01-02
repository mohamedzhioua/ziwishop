import { request, type ClientRequest, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { promisify } from 'node:util'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { LANGUAGES, type Language } from '../../src/languages.js'
import { inEachCurrency, plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { savesDuring, whileItWaits } from '../support/meeting.js'

interface Product {
  id: string
  version: number
  state: string
  texts: { language: Language; name: string | null; description: string | null }[]
  colours: {
    id: string
    texts: { language: Language; name: string | null }[]
    variants: {
      id: string
      sizeId: string
      code: string
      prices: { currency: string; amount: number }[]
      forSale: boolean
    }[]
    model: object | null
  }[]
  categories: string[]
  facts: object
  stock: { variantId: string; pieces: number }[]
}
interface Import {
  newProducts: number
  newVariants: number
  changedProducts: number
  wrong: { field: string; code: string }[]
  seen: string
}
type Rows = Record<string, string>[]

/** Every table that a file could change. */
const TABLES = [
  ...['product', 'product_text', 'fabric', 'product_in_category', 'colour', 'colour_text', 'variant', 'price'],
  ...['stock', 'stock_history', 'size', 'size_text', 'category', 'picture'],
]

const cellOf = (text: string) => (/[",;\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text)
/** A file with these rows. The first one says which columns there are. */
const fileOf = (rows: Rows, separator = ',') =>
  [Object.keys(rows[0]!), ...rows.map((row) => Object.values(row))]
    .map((cells) => `${cells.map(cellOf).join(separator)}\r\n`)
    .join('')

describe('products come in from a file', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const post = (path: string, payload: string | Buffer) =>
    app.inject({
      method: 'POST',
      url: `/api/admin/ziwi/products/${path}`,
      headers: { 'content-type': 'text/csv' },
      payload,
    })
  const look = async (file: string | Buffer) => {
    const answer = await post('file/look', file)
    expect(answer.statusCode, answer.body).toBe(200)
    return answer.json<Import>()
  }
  /** Both presses, one after the other. */
  const bringIn = async (file: string) => {
    const seen = await look(file)
    expect(seen.wrong).toEqual([])
    const answer = await post(`file?seen=${seen.seen}`, file)
    expect(answer.statusCode, answer.body).toBe(200)
    expect(answer.json()).toEqual(seen)
    return seen
  }
  const download = async (language: Language = 'en') =>
    (await app.inject(`/api/admin/ziwi/products/file?language=${language}`)).body

  /** The rows of the file that the shop writes, by the names of their columns. */
  const rows = async (): Promise<Rows> => {
    const file = (await download()).slice(1)
    const all: string[][] = [[]]
    for (const [, quoted, plain, end] of file.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g)) {
      all.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain!)
      if (end === '\r\n') all.push([])
    }
    const [head, ...cells] = all.slice(0, -1)
    return cells.map((row) => Object.fromEntries(row.map((cell, at) => [head![at]!, cell])))
  }
  /** The same rows with other values in the one that has this code. */
  const changed = async (code: string, values: Record<string, string>) =>
    (await rows()).map((row) => (row.code === code ? { ...row, ...values } : row))

  const products = async () => {
    const { products } = (await app.inject('/api/admin/ziwi/products?size=100')).json<{ products: { id: string }[] }>()
    return await Promise.all(
      products.map(async ({ id }) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()),
    )
  }
  const productWith = async (code: string) =>
    (await products()).find(({ colours }) =>
      colours.some(({ variants }) => variants.some((variant) => variant.code === code)),
    )!
  const variantWith = async (code: string) =>
    (await productWith(code)).colours.flatMap(({ variants }) => variants).find((variant) => variant.code === code)!
  const everything = async () => {
    const tables = TABLES.map(
      async (table) => (await pool.query(`SELECT * FROM ${table} AS t ORDER BY t::text`)).rows as object[],
    )
    return await Promise.all(tables)
  }
  const receive = async (code: string, pieces: number) => {
    const lines = [{ variantId: (await variantWith(code)).id, pieces }]
    const answer = await app.inject({
      method: 'POST',
      url: '/api/admin/ziwi/stock/changes',
      payload: { reason: 'received', lines },
    })
    expect(answer.statusCode).toBe(200)
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    // For the test that needs a real connection. All others ask with `inject`.
    await app.listen(0, '127.0.0.1')
  })
  /** COAT in navy (S, M) and sand (S), with 5 pieces of COAT-NAVY-S; and SHIRT-NAVY-M. */
  beforeEach(async () => {
    await pool.query('TRUNCATE product, category, size CASCADE')
    const prices = inEachCurrency(5900)
    await fillIn(app, {
      texts: { en: { name: 'Coat', description: 'Warm; "very" warm,\nand long.' }, ar: { name: 'معطف' } },
      colours: [
        {
          texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } },
          variants: [
            { size: 'S', code: 'COAT-NAVY-S', prices },
            { size: 'M', code: 'COAT-NAVY-M', prices },
          ],
        },
        { texts: { en: { name: 'Sand' } }, variants: [{ size: 'S', code: '10-12', prices }] },
      ],
    })
    await fillIn(app, plainProduct('Shirt'))
    await receive('COAT-NAVY-S', 5)
  })
  afterAll(() => app.close())

  it('a file with one bad row changes nothing and names the row', async () => {
    const before = await everything()
    const good = await changed('SHIRT-NAVY-M', { price_EUR: '61.00', pieces_new: '4' })
    // The shirt is the newest, so it stands in row 2, and the three of the coat in rows 3 to 5.
    expect(good.map(({ code }) => code)).toEqual(['SHIRT-NAVY-M', 'COAT-NAVY-S', 'COAT-NAVY-M', "'10-12"])
    const file = fileOf([...good.slice(0, 3), { ...good[3]!, price_GBP: 'sixty' }])

    const seen = await look(file)
    expect(seen.wrong).toEqual([{ field: '/5/price_GBP', code: 'not-valid' }])
    const answer = await post(`file?seen=${seen.seen}`, file)
    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/5/price_GBP', code: 'not-valid' }],
    })
    expect(await everything()).toEqual(before)
  })

  it('names every fault with its row and its column, not only the first', async () => {
    const before = await everything()
    const [shirt, small, medium, sand] = await rows()
    const file = fileOf([
      { ...shirt!, 'name:en': '', price_TND: '', size: 'XXXL' },
      { ...small!, for_sale: 'perhaps', pieces_new: '-1' },
      { ...medium!, price_TND: '1,500', price_EUR: '0.00', fabric: 'wool 80 | silk 10', origin: 'Portugal' },
      { ...sand!, fabric: 'wool 80 | silk 10', origin: 'Portugal', categories: 'women' },
      { ...sand!, code: 'NEW-1', size: 'Nowhere', price_GBP: '1,000.00' },
    ])

    const { wrong } = await look(file)
    const found = wrong.map(({ field, code }) => `${field} ${code}`)
    expect(found).toEqual(
      expect.arrayContaining([
        '/2/name:en missing',
        '/2/price_TND missing',
        '/2/size differs',
        '/3/for_sale unknown',
        '/3/pieces_new not-a-whole-number',
        // Between the cells stands a comma, so this one is somebody's sign for thousands.
        '/4/price_TND not-valid',
        '/4/price_EUR too-small',
        '/6/size unknown',
        '/6/price_GBP not-valid',
      ]),
    )
    // The rows of the coat do not say the same, and what most of them say is wrong as well.
    expect(found.some((fault) => /^\/\d\/categories differs$/.test(fault))).toBe(true)
    expect(found.some((fault) => /^\/\d\/fabric differs$/.test(fault))).toBe(true)
    expect(new Set(found).size).toBe(found.length)
    expect(await everything()).toEqual(before)
  })

  it('a file that comes back unchanged changes nothing', async () => {
    const texts = (name: string | null, description: string | null = null) =>
      LANGUAGES.map((language) => ({ language, name: language === 'en' ? name : null, description }))
    const add = async (payload: object) => {
      const answer = await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', payload })
      expect(answer.statusCode).toBe(201)
      return answer.json<Product>()
    }
    // Everything that a file can say in another way than the shop: marks, line breaks, no colour, no size, no price.
    await add({ texts: texts("'t Hart =1+1", '=1+1\r\n"quoted"; and\n, more') })
    const bare = await add({ texts: texts('No size yet') })
    const withColour = await app.inject({
      method: 'PUT',
      url: `/api/admin/ziwi/products/${bare.id}`,
      payload: { ...bare, colours: [{ texts: texts('007'), variants: [] }] },
    })
    expect(withColour.statusCode, withColour.body).toBe(200)
    const coat = await productWith('COAT-NAVY-S')
    const facts = {
      fit: 'slim',
      fabric: [
        { fibre: 'silk', percent: 50 },
        { fibre: 'wool', percent: 50 },
      ],
      lining: [],
      care: LANGUAGES.map((language) => ({ language, text: '-30°' })),
      origin: 'PT',
    }
    const [navy, sand] = coat.colours
    const model = { height: 178, sizeId: navy!.variants[0]!.sizeId }
    const saved = await app.inject({
      method: 'PUT',
      url: `/api/admin/ziwi/products/${coat.id}`,
      payload: { ...coat, facts, colours: [{ ...navy!, model }, sand] },
    })
    expect(saved.statusCode, saved.body).toBe(200)
    await pool.query(`DELETE FROM price WHERE currency = 'GBP'
      AND variant_id = (SELECT id FROM variant WHERE code = 'SHIRT-NAVY-M')`)
    const before = await everything()

    for (const language of LANGUAGES) {
      const nothing = { newProducts: 0, newVariants: 0, changedProducts: 0, wrong: [] }
      expect(await bringIn(await download(language))).toMatchObject(nothing)
    }
    // Excel takes the zeros at the end of a price away, and may leave out the empty cells at the end of a line.
    const fromExcel = (await download('fr')).replaceAll(/,(\d*?)0+(?=;)/g, (_, kept: string) => kept && `,${kept}`)
    expect(fromExcel).toContain(';177;59;59,01;')
    expect(await bringIn(fromExcel.replaceAll(/;+\r\n/g, '\r\n'))).toMatchObject({ changedProducts: 0 })
    expect(await everything()).toEqual(before)
  })

  it('says first what would change, and writes it at the second press', async () => {
    const before = await everything()
    const file = fileOf(
      (await rows()).map((row) => ({
        ...row,
        ...(row.code !== 'SHIRT-NAVY-M' && { 'name:fr': 'Manteau' }),
        ...(row.code === 'COAT-NAVY-M' && { price_TND: '190.5', pieces_new: '3', for_sale: 'no' }),
      })),
    )

    const seen = await look(file)
    expect(seen).toMatchObject({ newProducts: 0, newVariants: 0, changedProducts: 1, wrong: [] })
    expect(await everything()).toEqual(before)

    await bringIn(file)
    const coat = await productWith('COAT-NAVY-M')
    expect(coat.texts.find(({ language }) => language === 'fr')!.name).toBe('Manteau')
    expect(coat.version).toBe(2)
    const medium = await variantWith('COAT-NAVY-M')
    expect(medium).toMatchObject({ forSale: false })
    expect(medium.prices).toContainEqual({ currency: 'TND', amount: 190_500 })
    expect(coat.stock.find(({ variantId }) => variantId === medium.id)!.pieces).toBe(3)
    const { rows: history } = await pool.query<object>(
      'SELECT change, pieces_after, reason FROM stock_history WHERE variant_id = $1',
      [medium.id],
    )
    expect(history).toEqual([{ change: 3, pieces_after: 3, reason: 'imported' }])
    // The shirt was in the file too, and nothing of it is new.
    expect((await productWith('SHIRT-NAVY-M')).version).toBe(1)

    // No answer came, and somebody sends it again: what is there already is no change.
    expect(await look(file)).toMatchObject({ changedProducts: 0, wrong: [] })
  })

  it('keeps a text about care in a language in which the product has no other text', async () => {
    const care = (product: Product) => (product.facts as { care: { language: Language; text: string | null }[] }).care
    await pool.query(`DELETE FROM product_text WHERE language = 'fr'
      AND product_id = (SELECT product_id FROM product_text WHERE name = 'Coat')`)
    await bringIn('code,care:fr\r\nCOAT-NAVY-S,Laver à la main\r\n')
    expect(care(await productWith('COAT-NAVY-S'))).toContainEqual({ language: 'fr', text: 'Laver à la main' })
  })

  it('changes only prices when the file has only codes and prices', async () => {
    const [before, shirt] = [await productWith('COAT-NAVY-S'), await productWith('SHIRT-NAVY-M')]
    await bringIn('code;price_EUR\r\ncoat-navy-s;1177,5\r\n')

    const after = await productWith('COAT-NAVY-S')
    before.colours[0]!.variants[0]!.prices.find(({ currency }) => currency === 'EUR')!.amount = 117_750
    expect(after).toEqual({ ...before, version: 2 })
    expect(await productWith('SHIRT-NAVY-M')).toEqual(shirt)
  })

  it('makes a new product, a new colour and a new size, which nobody has shown yet', async () => {
    const women = await app.inject({
      method: 'POST',
      url: '/api/admin/ziwi/categories',
      payload: { parentId: null, texts: LANGUAGES.map((language) => ({ language, name: 'Women' })) },
    })
    const coat = await productWith('COAT-NAVY-S')
    const empty = Object.fromEntries(Object.keys((await rows())[0]!).map((column) => [column, '']))
    const prices = { price_TND: '90.000', price_EUR: '30.00', price_GBP: '25.00' }
    const scarf = { ...empty, ...prices, product: 'scarf', 'name:en': 'Scarf', categories: 'women', origin: 'IT' }
    const file = fileOf([
      { ...scarf, code: 'scarf-red-s', colour: 'red', size: 's', 'colour_name:en': 'Red', pieces_new: '7' },
      { ...scarf, code: 'SCARF-BLUE-S', colour: 'blue', size: 'S', 'colour_name:en': 'Blue', for_sale: 'no' },
      { ...scarf, code: 'SCARF-RED-M', colour: 'red', size: 'M', 'colour_name:en': 'Red' },
    ])
    expect(await bringIn(file)).toMatchObject({ newProducts: 1, newVariants: 3, changedProducts: 0 })

    const made = await productWith('SCARF-RED-S')
    expect(made).toMatchObject({ state: 'not-shown', categories: [women.json<{ id: string }>().id] })
    expect(made.colours.map(({ texts }) => texts.find(({ language }) => language === 'en')!.name)).toEqual([
      'Red',
      'Blue',
    ])
    expect(made.colours.map(({ variants }) => variants.map(({ code, forSale }) => [code, forSale]))).toEqual([
      [
        ['SCARF-RED-S', true],
        ['SCARF-RED-M', true],
      ],
      [['SCARF-BLUE-S', false]],
    ])
    expect(made.stock.map(({ pieces }) => pieces).toSorted()).toEqual([0, 0, 7])

    // The same words again: the codes say what they mean by now. And a size more for a colour that is there.
    const more = [
      { product: 'scarf', colour: 'red', code: 'SCARF-RED-S', size: 'S', ...prices },
      { product: 'scarf', colour: 'red', code: 'SCARF-RED-L', size: 'M', ...prices },
      { product: coat.id, colour: coat.colours[1]!.id, code: 'COAT-SAND-M', size: 'M', ...prices },
    ]
    expect((await look(fileOf(more))).wrong).toEqual([{ field: '/3/size', code: 'taken' }])
    expect(await bringIn(fileOf([more[0]!, more[2]!]))).toMatchObject({
      newProducts: 0,
      newVariants: 1,
      changedProducts: 1,
    })
    expect((await productWith('COAT-SAND-M')).id).toBe(coat.id)
  })

  it('takes a file with new products a second time, and then nothing of it is new', async () => {
    const prices = { price_TND: '90.000', price_EUR: '30.00', price_GBP: '25.00' }
    const scarf = { product: 'scarf', 'name:en': 'Scarf', 'colour_name:en': 'Red', ...prices, pieces: '', for_sale: '' }
    const file = fileOf([
      { ...scarf, code: 'SCARF-RED-S', colour: 'red', size: 'S', pieces_new: '7' },
      { ...scarf, code: 'SCARF-RED-M', colour: 'red', size: 'M', pieces_new: '0' },
    ])
    expect(await bringIn(file)).toMatchObject({ newProducts: 1, newVariants: 2 })
    const before = await everything()

    expect(await bringIn(file)).toMatchObject({ newProducts: 0, newVariants: 0, changedProducts: 0 })
    expect(await everything()).toEqual(before)

    // One was sold since then. Now the number in the file is an old one, and `pieces` has to say what it was.
    await pool.query(`UPDATE stock SET pieces = 6 WHERE variant_id = '${(await variantWith('SCARF-RED-S')).id}'`)
    expect((await look(file)).wrong).toEqual([{ field: '/2/pieces', code: 'missing' }])
  })

  it('refuses a new product and a new colour without any code: the same file would make them again', async () => {
    const coat = await productWith('COAT-NAVY-S')
    const prices = { price_TND: '90.000', price_EUR: '30.00', price_GBP: '25.00' }
    const empty = { code: '', product: '', colour: '', size: '', 'colour_name:en': '', price_TND: '' }
    const row = (values: Record<string, string>) => ({ ...empty, price_EUR: '', price_GBP: '', ...values })
    const rows = [
      row({ product: 'bare' }),
      row({ product: 'bag', colour: 'black', 'colour_name:en': 'Black' }),
      row({ product: coat.id, colour: 'red', 'colour_name:en': 'Red' }),
      row({ product: coat.id, colour: 'red', 'colour_name:en': 'Red' }),
      row({ product: 'hat', colour: 'grey', 'colour_name:en': 'Grey' }),
      row({ product: 'hat', colour: 'grey', 'colour_name:en': 'Grey', code: 'HAT-GREY-S', size: 'S', ...prices }),
      row({ product: 'hat', colour: 'blue', 'colour_name:en': 'Blue' }),
    ]
    const names: Record<string, string> = { bare: 'Bare', bag: 'Bag', hat: 'Hat', [coat.id]: 'Coat' }
    const file = fileOf(rows.map((row) => ({ ...row, 'name:en': names[row.product]! })))

    expect((await look(file)).wrong).toEqual([
      { field: '/2/code', code: 'missing' },
      { field: '/3/code', code: 'missing' },
      { field: '/4/code', code: 'missing' },
      { field: '/8/code', code: 'missing' },
    ])
  })

  it('never brings back pieces that were sold since the file was made', async () => {
    const file = fileOf(await changed('COAT-NAVY-S', { pieces_new: '9' }))
    const seen = await look(file)
    expect(seen.wrong).toEqual([])
    await receive('COAT-NAVY-S', 2)
    const before = await everything()

    const answer = await post(`file?seen=${seen.seen}`, file)
    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ fields: [{ field: '/3/pieces', code: 'changed' }] })
    expect((await look(file)).wrong).toEqual([{ field: '/3/pieces', code: 'changed' }])
    expect(await everything()).toEqual(before)

    // Without a new number the old one is only an old number.
    const old = fileOf((await rows()).map((row) => ({ ...row, pieces: '5' })))
    expect(await bringIn(old)).toMatchObject({ changedProducts: 0 })
    expect(await everything()).toEqual(before)
  })

  it('also not when they change while the file is being saved', async () => {
    const file = fileOf(await changed('COAT-NAVY-S', { pieces_new: '9', 'name:en': 'Coat' }))
    const { seen } = await look(file)
    const before = await variantWith('COAT-NAVY-S')
    const sold = `UPDATE stock SET pieces = 1 WHERE variant_id = '${before.id}'`

    const [answer] = await savesDuring(pool, sold, [() => post(`file?seen=${seen}`, file)])
    expect(answer!.statusCode).toBe(409)
    expect(answer!.json()).toMatchObject({ fields: [{ field: '/3/pieces', code: 'changed' }] })
  })

  it('sees the price that somebody saves while the file is being looked at', async () => {
    const [shirt, coat] = [await productWith('SHIRT-NAVY-M'), await productWith('COAT-NAVY-S')]
    // Products are read 50 at a time, so the coat is only read when the shirt is done.
    const bare = (
      await pool.query<{ id: string }>('INSERT INTO product SELECT FROM generate_series(1, 49) RETURNING id')
    ).rows
    const file = fileOf([
      { code: 'SHIRT-NAVY-M', product: shirt.id, 'name:fr': 'Chemise', price_EUR: '59.00' },
      ...bare.map(({ id }) => ({ code: '', product: id, 'name:fr': '', price_EUR: '' })),
      { code: 'COAT-NAVY-S', product: coat.id, 'name:fr': '', price_EUR: '59.00' },
    ])
    const [navy, sand] = coat.colours
    const [small, medium] = navy!.variants
    const prices = small!.prices.map((price) => (price.currency === 'EUR' ? { ...price, amount: 6900 } : price))
    const payload = { ...coat, colours: [{ ...navy!, variants: [{ ...small!, prices }, medium] }, sand] }

    const answer = await whileItWaits(
      pool,
      `SELECT 1 FROM product WHERE id = '${shirt.id}' FOR UPDATE`,
      () => post('file/look', file),
      async () => {
        const saved = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${coat.id}`, payload })
        expect(saved.statusCode, saved.body).toBe(200)
      },
    )
    // The file still has the old price of the coat. So whoever looked is told that the second press changes the coat too.
    expect(answer.json()).toMatchObject({ changedProducts: 2, wrong: [] })
  })

  it('keeps nothing when whoever sent the file has gone before the end', { timeout: 60_000 }, async () => {
    const SOON = { timeout: 20_000 }
    const file = fileOf(await changed('SHIRT-NAVY-M', { price_EUR: '61.00' }))
    const { seen } = await look(file)
    const before = await everything()
    const server: Server = app.getHttpServer()
    const { port } = server.address() as AddressInfo
    const path = `/api/admin/ziwi/products/file?seen=${seen}`
    const headers = { 'content-type': 'text/csv', 'content-length': Buffer.byteLength(file) }

    let impatient!: ClientRequest
    await whileItWaits(
      pool,
      `SELECT 1 FROM product WHERE id = '${(await productWith('SHIRT-NAVY-M')).id}' FOR UPDATE`,
      () => {
        impatient = request({ host: '127.0.0.1', port, method: 'POST', path, headers })
        const gone = new Promise((resolve) => impatient.on('error', resolve))
        impatient.end(file)
        return gone
      },
      async () => {
        impatient.destroy(new Error('It took too long.'))
        await expect.poll(() => promisify(server.getConnections.bind(server))(), SOON).toBe(0)
      },
    )
    // The next file is taken when this one is over. On a busy computer that can take longer than one second.
    await expect.poll(async () => (await post('file/look', file)).statusCode, SOON).toBe(200)
    expect(await everything()).toEqual(before)
  })

  it('is refused when somebody saves one of its products while the file is being saved', async () => {
    const file = fileOf(await changed('COAT-NAVY-S', { price_EUR: '61.00' }))
    const { seen } = await look(file)
    const coat = await productWith('COAT-NAVY-S')
    // The file has read the coat when it waits here. What it read is not so any more when it goes on.
    const saved = `UPDATE product SET version = version + 1 WHERE id = '${coat.id}'`

    const [answer] = await savesDuring(pool, saved, [() => post(`file?seen=${seen}`, file)])
    expect(answer!.statusCode).toBe(409)
    expect(answer!.json()).toMatchObject({ fields: [{ field: '/3/product', code: 'changed' }] })
    expect(await productWith('COAT-NAVY-S')).toEqual({ ...coat, version: coat.version + 1 })
  })

  it('names the row of a variant without a price in one currency, and the code when no row names it', async () => {
    await pool.query(`DELETE FROM price WHERE currency = 'GBP'
      AND variant_id IN (SELECT id FROM variant WHERE code IN ('COAT-NAVY-S', '10-12'))`)
    const coat = 'code,name:fr\r\n'

    const { wrong } = await look(`${coat}COAT-NAVY-M,Manteau\r\nCOAT-NAVY-S,Manteau\r\n`)
    expect(wrong).toEqual([
      { field: '/3/price_GBP', code: 'missing' },
      { field: '/variants/10-12/price_GBP', code: 'missing' },
    ])
  })

  it('is refused when somebody saved one of its products between the two presses', async () => {
    const file = fileOf(await changed('SHIRT-NAVY-M', { price_EUR: '61.00' }))
    const { seen } = await look(file)
    const coat = await productWith('COAT-NAVY-S')
    const save = {
      method: 'PUT',
      url: `/api/admin/ziwi/products/${coat.id}`,
      payload: { ...coat, categories: [] },
    } as const
    expect((await app.inject(save)).statusCode).toBe(200)
    const before = await everything()

    const answer = await post(`file?seen=${seen}`, file)
    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ fields: [{ field: 'seen', code: 'changed' }] })
    expect(await everything()).toEqual(before)

    // And when it is another file than the one that was looked at.
    const looked = await look(file)
    expect((await post(`file?seen=${looked.seen}`, `${file}\r\n`)).statusCode).toBe(409)
    expect((await post('file', file)).statusCode).toBe(400)
    expect(await everything()).toEqual(before)
  })

  it('keeps a text of a stranger as a text, whatever is in it', async () => {
    const evil = [`'; DROP TABLE product; --`, '<script>alert(1)</script>', '${1+1} {{1+1}} %s $1', '=cmd|calc!A1']
    // The file has the mark in front, as the shop writes it.
    const [name, french, arabic, description] = evil.map((text) => (/^['=]/.test(text) ? `'${text}` : text))
    await bringIn(
      fileOf([
        {
          code: 'SHIRT-NAVY-M',
          'name:en': name!,
          'name:fr': french!,
          'name:ar': arabic!,
          'description:en': description!,
        },
      ]),
    )

    const { texts } = await productWith('SHIRT-NAVY-M')
    const of = (asked: Language) => texts.find(({ language }) => language === asked)!
    expect([of('en').name, of('fr').name, of('ar').name, of('en').description]).toEqual(evil)

    const zero = await look('code,name:en\r\nSHIRT-NAVY-M,a\0b\r\nX\0Y,c\r\n')
    expect(zero.wrong).toEqual([
      { field: '/2/name:en', code: 'not-valid' },
      { field: '/3/code', code: 'not-valid' },
    ])
  })

  it('says what is wrong with a file that it cannot read', async () => {
    const before = await everything()
    const fault = async (file: string | Buffer) => {
      const answer = await post('file/look', file)
      expect(answer.statusCode, answer.body).toBe(400)
      return answer.json<{ fields: object[] }>().fields
    }
    // As an old Excel saves it, and as "Unicode text" does.
    expect(await fault(Buffer.from('code;name:fr\r\nA;Été\r\n', 'latin1'))).toEqual([{ field: '', code: 'not-utf-8' }])
    expect(await fault(Buffer.from('\ufeffcode\r\n', 'utf16le'))).toEqual([{ field: '', code: 'not-utf-8' }])

    const noHead = [{ field: '/1/code', code: 'missing' }]
    expect(await fault('code\tname:en\r\nA\tB\r\n')).toEqual(noHead)
    expect(await fault('SHIRT-NAVY-M,Shirt\r\n')).toEqual(noHead)
    expect(await fault('')).toEqual(noHead)
    expect(await fault('code,price_euro,code\r\n')).toEqual([
      { field: '/1/price_euro', code: 'unknown' },
      { field: '/1/code', code: 'taken' },
    ])
    expect(await fault(`code${',x'.repeat(100_000)}\r\n`)).toEqual([{ field: '/1', code: 'too-long' }])
    expect(await fault('code,name:en\r\nSHIRT-NAVY-M,Shirt\r\nA,"no end\r\n')).toEqual([
      { field: '/3', code: 'not-valid' },
    ])
    expect(await everything()).toEqual(before)
  })

  it('takes 12,000 rows, and not one more', async () => {
    const rows = (count: number) => `code\r\n${'\r\n'.repeat(count - 1)}SHIRT-NAVY-M\r\n`
    expect((await look(rows(12_000))).wrong).toEqual([])
    const tooMany = await post('file/look', rows(12_001))
    expect(tooMany.statusCode).toBe(400)
    expect(tooMany.json()).toMatchObject({ fields: [{ field: '', code: 'too-long' }] })
  })

  it('names a row with too many cells once, and both rows of one code', async () => {
    const wide = `code,name:en\r\nSHIRT-NAVY-M,Shirt${',x'.repeat(100_000)}\r\n`
    expect((await look(wide)).wrong).toEqual([{ field: '/2', code: 'too-long' }])

    const twice = 'code,price_EUR\r\nSHIRT-NAVY-M,60\r\n\r\nshirt-navy-m,61\r\n'
    expect((await look(twice)).wrong).toEqual([
      { field: '/2/code', code: 'taken' },
      { field: '/4/code', code: 'taken' },
    ])
    expect((await look('code,price_EUR\r\nSHIRT-NAVI-M,60\r\n')).wrong).toEqual([{ field: '/2/code', code: 'unknown' }])
  })

  it('takes no cell with more than 10,000 letters, and names it by its row and its column', async () => {
    const file = (letters: number) =>
      fileOf([
        { code: 'SHIRT-NAVY-M', 'description:en': '', categories: 'a|'.repeat(letters / 2) },
        { code: 'COAT-NAVY-S', 'description:en': '"'.repeat(letters), categories: '' },
      ])
    expect((await look(file(10_002))).wrong).toEqual([
      { field: '/2/categories', code: 'too-long' },
      { field: '/3/description:en', code: 'too-long' },
    ])
    // This one is read. What the form says to it is another question.
    expect((await look(file(10_000))).wrong).toEqual([
      { field: '/2/categories', code: 'unknown' },
      { field: '/3/description:en', code: 'too-long' },
    ])
  })

  it('takes a product back that is in more categories than 10,000 letters can name', async () => {
    await pool.query(`WITH added AS (
        INSERT INTO category (address, place) SELECT rpad(n || '-', 98, 'x'), n FROM generate_series(1, 120) n RETURNING id
      ) INSERT INTO product_in_category (product_id, category_id)
        SELECT product_id, added.id FROM added, product_text WHERE name = 'Coat'`)
    const file = await download()
    expect((await rows()).find(({ code }) => code === 'COAT-NAVY-S')!.categories!.length).toBeGreaterThan(10_000)

    expect(await bringIn(file)).toMatchObject({ changedProducts: 0 })
  })

  it('takes no file over 20 MB, and nothing that is no file', async () => {
    const line = `SHIRT-NAVY-M,${'x'.repeat(1000)}\r\n`
    const tooBig = await post('file/look', `code,name:en\r\n${line.repeat(21_000)}`)
    expect(tooBig.statusCode).toBe(413)

    const json = await app.inject({ method: 'POST', url: '/api/admin/ziwi/products/file/look', payload: { code: 1 } })
    expect(json.statusCode).toBe(415)
    // And a file is no body for a form.
    const headers = { 'content-type': 'text/csv' }
    const form = await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', headers, payload: 'code\r\n' })
    expect(form.statusCode).toBe(415)
  })

  it('reads one file at a time, and tells a second one to wait', async () => {
    const file = fileOf(await changed('SHIRT-NAVY-M', { price_EUR: '61.00' }))
    const shirt = await productWith('SHIRT-NAVY-M')
    let second: number | undefined
    const first = await whileItWaits(
      pool,
      `SELECT 1 FROM product WHERE id = '${shirt.id}' FOR UPDATE`,
      () => post('file/look', file),
      async () => {
        second = (await post('file/look', file)).statusCode
      },
    )
    expect(first.statusCode).toBe(200)
    expect(second).toBe(503)
    // The line is free again, also after a file that was refused.
    await post('file/look', 'nothing')
    expect((await look(file)).changedProducts).toBe(1)
  })
})
