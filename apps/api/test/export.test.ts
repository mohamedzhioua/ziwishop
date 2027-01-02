import type { AddressInfo } from 'node:net'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { ProductsFileRepository } from '../src/modules/catalogue/products-file.repository.js'
import { textCell } from '../src/modules/catalogue/products-file.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Product {
  id: string
  version: number
  texts: object[]
  colours: { id: string; texts: object[]; variants: { id: string }[] }[]
}

const HEAD = [
  ...['code', 'product', 'colour', 'size', 'name:en', 'name:fr', 'name:ar'],
  ...['colour_name:en', 'colour_name:fr', 'colour_name:ar', 'description:en', 'description:fr', 'description:ar'],
  ...['price_TND', 'price_EUR', 'price_GBP', 'pieces', 'pieces_new', 'for_sale', 'state', 'categories'],
  ...['fit', 'fabric', 'lining', 'care:en', 'care:fr', 'care:ar', 'origin', 'model_height', 'model_size'],
]

/** Reads a file as RFC 4180 says, and nothing more: a cell in quotes may hold the separator, a line break and `""`. */
function rowsIn(file: string, separator: string): string[][] {
  expect(file.startsWith('\ufeff')).toBe(true)
  expect(file.endsWith('\r\n')).toBe(true)
  const rows: string[][] = [[]]
  const cell = new RegExp(`(?:"((?:[^"]|"")*)"|([^"${separator}\\r\\n]*))(${separator}|\\r\\n)`, 'y')
  for (cell.lastIndex = 1; cell.lastIndex < file.length;) {
    const at = cell.lastIndex
    const [, quoted, plain, end] = cell.exec(file) ?? expect.fail(`no cell at ${at}: ${file.slice(at, at + 40)}`)
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain!)
    if (end === '\r\n') rows.push([])
  }
  return rows.slice(0, -1)
}

describe('a text in the file with the products', () => {
  it.each(['=1+1', '+33 1 23', '-Navy', '@SUM(A1)', '\t=1+1', '\r=1+1', '\n=1+1'])(
    'never runs as a formula: %j gets a mark in front',
    (text) => expect(textCell(text)).toBe(`'${text}`),
  )

  it('that begins with the mark itself gets one more, so that taking one away gives back every text', () => {
    expect(textCell("'t Hart")).toBe("''t Hart")
  })

  // Each of these was opened in Excel 16 with the region of Tunisia, and became a number, a date, a time or a percentage.
  it.each([
    ...['007', '1234567890123', '6-8', '10/12', '36,5', '1E5', '12:30', '5%', '10 €', '(5)', '1 1/2', '28/12/2026'],
    ...['3 mars', 'MARS-10', 'MAI20', 'DÉC-1', 'JUIN-12', 'AVR-5', 'SEP-40', '1-JAN', '10 AM', '6 P', '٣-٤'],
  ])('that a spreadsheet takes for a number or a day gets it too: %s', (text) =>
    expect(textCell(text)).toBe(`'${text}`),
  )

  it.each([
    ...[
      '42',
      '2026',
      '0',
      'XL',
      'S/M',
      'A1',
      'DRESS-12',
      'CREW-NAVY-M',
      'W32/L34',
      '501 jeans',
      '2-4 ans',
      '5 mm',
      'Jupe 38',
      'Marine 2',
    ],
    ...['Merino = wool', 'كنزة ميرينو', 'PT', 'wool 80 | silk 20', '019b6473-3b2e-7f00-8a77-0123456789ab'],
  ])('that stays what it is stands there alone: %s', (text) => expect(textCell(text)).toBe(text))
})

describe('the file with the products', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = (language: string) => app.inject(`/api/admin/ziwi/products/file?language=${language}`)
  /** The rows of the file by the names of their columns. */
  async function read(language: Language = 'en') {
    const [head, ...rows] = rowsIn((await ask(language)).body, language === 'en' ? ',' : ';')
    expect(head).toEqual(HEAD)
    return rows.map((row) => {
      expect(row).toHaveLength(HEAD.length)
      return Object.fromEntries(HEAD.map((name, at) => [name, row[at]!]))
    })
  }
  const send = async (method: 'POST' | 'PUT', path: string, payload: object) => {
    const answer = await app.inject({ method, url: `/api/admin/ziwi/${path}`, payload })
    expect(answer.statusCode, answer.body).toBeLessThan(300)
    return answer.json<Product>()
  }
  const texts = (given: Partial<Record<Language, object>>) =>
    LANGUAGES.map((language) => ({ language, name: null, description: null, ...given[language] }))
  const add = (name: string, description: string | null = null) =>
    send('POST', 'products', { texts: texts({ en: { name, description } }) })

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  afterAll(() => app.close())

  it('has its head also when there is no product', async () => {
    const answer = await ask('fr')

    expect(answer.statusCode).toBe(200)
    expect(answer.headers['content-type']).toBe('text/csv; charset=utf-8')
    expect(answer.body).toBe(`\ufeff${HEAD.join(';')}\r\n`)
  })

  it('has one row for each variant, with all of its product in each', async () => {
    const prices = (euros: number) => ({ TND: euros * 30, EUR: euros, GBP: 5 })
    await fillIn(app, {
      texts: { en: { name: 'Coat', description: 'Warm; "very" warm,\nand long.' }, ar: { name: 'معطف' } },
      colours: [
        {
          texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } },
          variants: [
            { size: 'L', code: 'COAT-NAVY-L', prices: prices(5950) },
            { size: 'S', code: 'COAT-NAVY-S', prices: prices(120_000) },
          ],
        },
        { texts: { en: { name: 'Sand' } }, variants: [{ size: 'S', code: '10-12', prices: prices(5900) }] },
      ],
    })
    const { products } = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>()
    const opened = (await app.inject(`/api/admin/ziwi/products/${products[0]!.id}`)).json<Product>()
    const { sizes } = (await app.inject('/api/admin/ziwi/sizes')).json<{ sizes: { id: string; name: string }[] }>()
    const women = await send('POST', 'categories', { parentId: null, texts: texts({ en: { name: 'Women' } }) })
    const coats = await send('POST', 'categories', { parentId: women.id, texts: texts({ en: { name: 'Coats' } }) })
    const gifts = await send('POST', 'categories', { parentId: null, texts: texts({ en: { name: 'Gifts' } }) })
    const [navy, sand] = opened.colours
    const [small, large] = navy!.variants
    await send('PUT', `products/${opened.id}`, {
      ...opened,
      colours: [
        {
          ...navy!,
          variants: [small, { ...large, forSale: false }],
          model: { height: 178, sizeId: sizes.find(({ name }) => name === 'S')!.id },
        },
        sand,
      ],
      categories: [coats.id, gifts.id],
      facts: {
        fit: 'relaxed',
        fabric: [
          { fibre: 'polyamide', percent: 20 },
          { fibre: 'wool', percent: 80 },
        ],
        lining: [{ fibre: 'viscose', percent: 100 }],
        care: LANGUAGES.map((language) => ({ language, text: language === 'fr' ? 'Laver à la main.' : null })),
        origin: 'PT',
      },
    })
    await send('POST', 'stock/changes', { reason: 'received', lines: [{ variantId: small!.id, pieces: 7 }] })

    const ofProduct = {
      product: opened.id,
      'name:en': 'Coat',
      'name:fr': '',
      'name:ar': 'معطف',
      'description:en': 'Warm; "very" warm,\nand long.',
      'description:fr': '',
      'description:ar': '',
      pieces: '0',
      pieces_new: '',
      for_sale: 'yes',
      state: 'in-shop',
      categories: 'gifts | women-coats',
      fit: 'relaxed',
      fabric: 'wool 80 | polyamide 20',
      lining: 'viscose 100',
      'care:en': '',
      'care:fr': 'Laver à la main.',
      'care:ar': '',
      origin: 'PT',
    }
    const ofNavy = {
      ...ofProduct,
      colour: navy!.id,
      'colour_name:en': 'Navy',
      'colour_name:fr': 'Marine',
      'colour_name:ar': '',
      model_height: '178',
      model_size: 'S',
    }
    const rows = [
      {
        ...ofNavy,
        code: 'COAT-NAVY-S',
        size: 'S',
        price_TND: '3600.000',
        price_EUR: '1200.00',
        price_GBP: '0.05',
        pieces: '7',
      },
      {
        ...ofNavy,
        code: 'COAT-NAVY-L',
        size: 'L',
        price_TND: '178.500',
        price_EUR: '59.50',
        price_GBP: '0.05',
        for_sale: 'no',
      },
      {
        ...ofProduct,
        code: "'10-12",
        colour: sand!.id,
        size: 'S',
        'colour_name:en': 'Sand',
        'colour_name:fr': '',
        'colour_name:ar': '',
        price_TND: '177.000',
        price_EUR: '59.00',
        price_GBP: '0.05',
        model_height: '',
        model_size: '',
      },
    ]
    expect(await read('en')).toEqual(rows)

    // For an admin in another language the spreadsheet has `;` between the cells, and the prices a comma.
    const withComma = rows.map((row) => ({
      ...row,
      price_TND: row.price_TND.replace('.', ','),
      price_EUR: row.price_EUR.replace('.', ','),
      price_GBP: row.price_GBP.replace('.', ','),
    }))
    expect(await read('fr')).toEqual(withComma)
    expect(await read('ar')).toEqual(withComma)
  })

  it('leaves a price empty that is not there', async () => {
    await fillIn(app, plainProduct('Old'))
    await pool.query(`DELETE FROM price WHERE currency <> 'EUR'
      AND variant_id = (SELECT id FROM variant WHERE code = 'OLD-NAVY-M')`)

    expect((await read()).find(({ code }) => code === 'OLD-NAVY-M')).toMatchObject({
      price_TND: '',
      price_EUR: '59.00',
      price_GBP: '',
    })
  })

  it('has one row for a colour without a size, and for a product without a colour', async () => {
    const scarf = await add('Scarf')
    const bare = { product: scarf.id, 'name:en': 'Scarf', state: 'not-shown' }
    const noVariant = { code: '', size: '', price_TND: '', price_EUR: '', price_GBP: '', pieces: '', for_sale: '' }
    const rowsOfScarf = async () => (await read()).filter(({ product }) => product === scarf.id)

    expect(await rowsOfScarf()).toEqual([expect.objectContaining({ ...bare, ...noVariant, colour: '' })])

    const colour = { texts: texts({ en: { name: 'Red' } }), variants: [] }
    const saved = await send('PUT', `products/${scarf.id}`, { ...scarf, colours: [colour] })
    const red = { colour: saved.colours[0]!.id, 'colour_name:en': 'Red' }
    expect(await rowsOfScarf()).toEqual([expect.objectContaining({ ...bare, ...noVariant, ...red })])
  })

  it('puts the mark before every text of staff that a spreadsheet would run', async () => {
    const { id } = await add('=HYPERLINK("https://example.com")', '@SUM(1), "a";\r\nb')
    const facts = {
      ...{ fit: null, fabric: [], lining: [], origin: null },
      care: LANGUAGES.map((language) => ({ language, text: '+1' })),
    }
    const opened = (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
    const colours = [{ texts: texts({ en: { name: '-1+1' } }), variants: [] }]
    await send('PUT', `products/${id}`, { ...opened, colours, facts })

    for (const language of LANGUAGES) {
      expect((await read(language)).find(({ product }) => product === id)).toMatchObject({
        'name:en': `'=HYPERLINK("https://example.com")`,
        'colour_name:en': "'-1+1",
        'description:en': `'@SUM(1), "a";\r\nb`,
        'care:ar': "'+1",
      })
    }
  })

  it('has every product once, the newest first, also when they are read in several parts', async () => {
    const known = (await read()).length
    await pool.query(`WITH made AS (INSERT INTO product SELECT FROM generate_series(1, 120) RETURNING id)
      INSERT INTO product_text (product_id, language, name) SELECT id, 'en', 'Many' FROM made`)

    const ids = (await read()).map(({ product }) => product!)
    const many = ids.slice(0, 120)
    expect(ids).toHaveLength(known + 120)
    expect(new Set(many).size).toBe(120)
    expect(many).toEqual(many.toSorted().reverse())
  })

  it('refuses a language that the admin does not have', async () => {
    const answer = await ask('de')

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ fields: [{ field: 'language', code: 'unknown' }] })
  })

  // More products than one part has are there since the test above.
  it('never looks whole when it breaks off in the middle', async () => {
    const files = app.get(ProductsFileRepository, { strict: false })
    const page = files.page.bind(files)
    await app.listen(0, '127.0.0.1')
    const { port } = app.getHttpServer().address() as AddressInfo
    const download = () => fetch(`http://127.0.0.1:${port}/api/admin/ziwi/products/file?language=en`)

    expect(rowsIn(`\ufeff${await (await download()).text()}`, ',').length).toBeGreaterThan(120)

    const broken = vi.spyOn(files, 'page').mockImplementationOnce(page).mockRejectedValue(new Error('no database'))
    const answer = await download()
    expect(answer.status).toBe(200)
    await expect(answer.text()).rejects.toThrow()

    // Nothing was sent yet: then it is an error like every other one.
    const none = await download()
    expect(none.status).toBe(500)
    expect(none.headers.get('content-type')).toContain('application/problem+json')
    broken.mockRestore()
  })
})
