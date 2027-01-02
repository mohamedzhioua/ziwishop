import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { fillIn, firstProduct, secondProduct, withWord } from '../src/fill-in.js'
import { PicturesService } from '../src/modules/catalogue/pictures.service.js'
import { inEachCurrency, plainProduct, priceList, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

describe('filling in a product', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
  })
  afterAll(() => app.close())

  const rows = async () => {
    const counts = [
      'product',
      'product_text',
      'colour',
      'colour_text',
      'variant',
      'price',
      'size',
      'stock',
      'picture',
    ].map((table) => `(SELECT count(*)::int FROM ${table}) AS ${table}`)
    return (await database.pool.query<Record<string, number>>(`SELECT ${counts.join(', ')}`)).rows[0]
  }
  const variant = (code: string, euros: number, size = 'M') => ({ size, code, prices: inEachCurrency(euros) })
  const texts = { en: { name: 'Navy' } }

  it('keeps nothing of a product when the database refuses one of its rows', async () => {
    const before = await rows()
    const twice = [variant('TWICE', 100, 'S'), variant('TWICE', 100, 'M')]

    await expect(fillIn(app, plainProduct('Twice', { colours: [{ texts, variants: twice }] }))).rejects.toThrow()
    expect(await rows()).toEqual(before)
  })

  it.each([
    { what: 'in another currency', wrong: { USD: 100 }, why: /in TND, EUR, GBP, not 100 USD/ },
    { what: 'of 0', wrong: { GBP: 0 }, why: /at least 1, .* not 0 GBP/ },
  ])('keeps nothing of a product when pricing refuses its last price, one $what', async ({ wrong, why }) => {
    const before = await rows()
    const variants = [
      variant('GOOD', 100, 'S'),
      { size: 'M', code: 'BAD', prices: { ...inEachCurrency(100), ...wrong } },
    ]

    await expect(fillIn(app, plainProduct('Wrong', { colours: [{ texts, variants }] }))).rejects.toThrow(why)
    expect(await rows()).toEqual(before)
  })

  it('leaves a product in the admin, not shown yet, when one of its pictures cannot be kept', async () => {
    vi.spyOn(app.get(PicturesService, { strict: false }), 'add').mockRejectedValueOnce(new Error('the disk is full'))
    await expect(fillIn(app, plainProduct('Unseen'))).rejects.toThrow('the disk is full')

    const admin = (await app.inject('/api/admin/ziwi/products')).json<{ products: object[] }>()
    expect(admin.products[0]).toMatchObject({ state: 'not-shown', colours: [{ missing: ['picture'] }] })
  })

  it('keeps a code in capitals, with its price in each currency, and refuses one that is no code', async () => {
    const named = (code: string) => plainProduct('Cap', { colours: [{ texts, variants: [variant(code, 100)] }] })
    await fillIn(app, named('cap-1'))
    const admin = (await app.inject('/api/admin/ziwi/products')).json<{ products: object[] }>()
    expect(admin.products[0]).toMatchObject({ colours: [{ variants: [{ code: 'CAP-1', prices: priceList(100) }] }] })

    const before = await rows()
    await expect(fillIn(app, named('Cap 2'))).rejects.toThrow(/"Cap 2" is no code/)
    expect(await rows()).toEqual(before)
  })

  it('gives each variant its stock line, with 0 pieces', async () => {
    const variants = [variant('LINE-S', 100, 'S'), variant('LINE-M', 100)]
    await fillIn(app, plainProduct('Line', { colours: [{ texts, variants }] }))

    const { rows: lines } = await database.pool.query<object>(
      `SELECT code, pieces FROM variant LEFT JOIN stock ON variant_id = variant.id WHERE code LIKE 'LINE-%' ORDER BY code`,
    )
    expect(lines).toEqual(['LINE-M', 'LINE-S'].map((code) => ({ code, pieces: 0 })))
  })

  it('gives each variant so many pieces, with a line in the history, when it is told how many', async () => {
    const variants = [variant('FULL-S', 100, 'S'), variant('FULL-M', 100)]
    await fillIn(app, plainProduct('Full', { colours: [{ texts, variants }] }), 10)

    const { rows: lines } = await database.pool.query<object>(
      `SELECT code, pieces, change, reason FROM variant JOIN stock ON stock.variant_id = variant.id
       JOIN stock_history ON stock_history.variant_id = variant.id WHERE code LIKE 'FULL-%' ORDER BY code`,
    )
    expect(lines).toEqual(['FULL-M', 'FULL-S'].map((code) => ({ code, pieces: 10, change: 10, reason: 'received' })))
  })

  it('finds a size that staff wrote in other capitals, and adds no second one', async () => {
    await fillIn(app, plainProduct('Scarf'))
    await database.pool.query("UPDATE size SET name = 'm' WHERE name = 'M'")
    await fillIn(app, plainProduct('Shawl'))

    const { rows: sizes } = await database.pool.query("SELECT name FROM size WHERE lower(name) = 'm'")
    expect(sizes).toEqual([{ name: 'm' }])
  })

  it('refuses a product or a colour without a name in the main language', async () => {
    const noName = plainProduct('Nameless', { texts: { fr: { name: 'Sans nom' } } })
    const noColour = plainProduct('Colourless', { colours: [{ texts: { fr: { name: 'Bleu' } }, variants: [] }] })

    await expect(fillIn(app, noName)).rejects.toThrow(/main language/)
    await expect(fillIn(app, noColour)).rejects.toThrow(/main language/)
  })

  it('gives a taken address a number', async () => {
    const twin = (code: string) => plainProduct('Twin', { colours: [{ texts, variants: [variant(code, 100)] }] })
    for (const code of ['TWIN-1', 'TWIN-2', 'TWIN-3']) await fillIn(app, twin(code))

    const { rows: found } = await database.pool.query(
      "SELECT address FROM colour WHERE address LIKE 'twin%' ORDER BY id",
    )
    expect(found).toEqual([{ address: 'twin-navy' }, { address: 'twin-navy-2' }, { address: 'twin-navy-3' }])
  })

  it('knows two products: one with a price per size, one with one price and an address in Arabic letters', async () => {
    await fillIn(app, firstProduct)
    await fillIn(app, secondProduct)
    const answer = await app.inject('/api/shop/ziwi/products?country=fr&language=en&size=2')
    const { products } = answer.json<{ products: { colours: { address: string; samePrice: boolean }[] }[] }>()

    // The same two again: only with a word of their own, because each code exists once.
    await expect(fillIn(app, secondProduct)).rejects.toThrow(/variant_shop_id_code_key/)
    await fillIn(app, withWord(secondProduct, 'k3x'))
    const again = await app.inject(
      `/api/shop/ziwi/products/${encodeURIComponent('kaftan-قفطان-k3x-white')}?country=fr&language=ar`,
    )
    expect(again.json()).toMatchObject({
      name: 'قفطان k3x',
      colour: { variants: [{ code: 'KAFTAN-WHITE-S-K3X' }, {}] },
    })

    expect(products[0]!.colours.every(({ samePrice }) => samePrice)).toBe(true)
    expect(products[0]!.colours[0]!.address).toMatch(/\p{Script=Arabic}/u)
    expect(products[1]!.colours).toHaveLength(2)
    expect(products[1]!.colours.some(({ samePrice }) => !samePrice)).toBe(true)
  })
})
