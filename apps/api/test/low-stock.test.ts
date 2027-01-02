import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Line {
  variantId: string
  pieces: number
  lowLevel: number
}
interface Product {
  id: string
  version: number
  colours: { variants: object[] }[]
  stock: Line[]
}
interface LowStock {
  page: number
  size: number
  total: number
  mainLanguage: string
  variants: { productId: string; code: string; size: string; pieces: number; lowLevel: number }[]
}

const LIMIT = 1_000_000

describe('low stock', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let coats = 0

  const read = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
  const setLevels = (lines: unknown) =>
    app.inject({ method: 'PUT', url: '/api/admin/ziwi/stock/low-levels', payload: { lines } })
  const change = async (reason: string, ...lines: { variantId: string; pieces: number }[]) => {
    const answer = await app.inject({
      method: 'POST',
      url: '/api/admin/ziwi/stock/changes',
      payload: { reason, lines },
    })
    expect(answer.statusCode).toBe(200)
  }
  const list = async (query = '?size=100') => (await app.inject(`/api/admin/ziwi/low-stock${query}`)).json<LowStock>()
  /** The lines of one product: its sizes with their pieces and their low level, in the order of the list. */
  const linesOf = async (productId: string) =>
    (await list()).variants
      .filter((line) => line.productId === productId)
      .map(({ size, pieces, lowLevel }) => [size, pieces, lowLevel])

  /** A new coat in the shop. Each size has so many pieces, and the low level beside them when there is one. */
  async function coat(sizes: Partial<Record<'S' | 'M' | 'L' | 'XL', [pieces: number, lowLevel?: number]>>) {
    coats += 1
    const prices = inEachCurrency(5900)
    const variants = Object.keys(sizes).map((size) => ({ size, code: `COAT-${coats}-${size}`, prices }))
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }))
    const { id } = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>().products[0]!
    const ids = (await read(id)).stock.map(({ variantId }) => variantId)
    const typed = Object.values(sizes).map(([pieces, lowLevel], at) => ({ variantId: ids[at]!, pieces, lowLevel }))
    const came = typed.filter(({ pieces }) => pieces > 0)
    if (came.length > 0) await change('received', ...came.map(({ variantId, pieces }) => ({ variantId, pieces })))
    const levels = typed.flatMap(({ variantId, lowLevel }) =>
      lowLevel === undefined ? [] : [{ variantId, lowLevel, seen: 2 }],
    )
    if (levels.length > 0) expect((await setLevels(levels)).statusCode).toBe(200)
    return { id, ids: ids as [string, string, string] }
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  afterAll(() => app.close())

  describe('the list', () => {
    it('has each variant with fewer pieces than its low level, the sold-out ones first, and never one with level 0', async () => {
      const { id } = await coat({ S: [4, 5], M: [0, 0], L: [1], XL: [0] })
      const other = await coat({ S: [0, 1], M: [2], L: [3, 3], XL: [40, 0] })

      expect(await linesOf(id)).toEqual([
        ['XL', 0, 2],
        ['L', 1, 2],
        ['S', 4, 5],
      ])
      expect(await linesOf(other.id)).toEqual([['S', 0, 1]])
      const pieces = (await list()).variants.map(({ pieces }) => pieces)
      expect(pieces).toEqual(pieces.toSorted((a, b) => a - b))
    })

    it('says which variant it is: the names of its product and its colour in each language, its size and its code', async () => {
      const code = `COAT-${coats + 1}-M`
      const { id, ids } = await coat({ M: [1] })
      const name = `Coat ${coats}`
      const inEnglish = (name: string) => [
        { language: 'ar', name: null },
        { language: 'fr', name: null },
        { language: 'en', name },
      ]

      const { variants, mainLanguage } = await list()
      expect(mainLanguage).toBe('en')
      expect(variants.filter(({ productId }) => productId === id)).toEqual([
        {
          variantId: ids[0],
          productId: id,
          productTexts: inEnglish(name),
          colourTexts: inEnglish('Navy'),
          size: 'M',
          code,
          pieces: 1,
          promised: 0,
          lowLevel: 2,
        },
      ])
    })

    it('changes with the pieces and with the low level', async () => {
      const { id, ids } = await coat({ S: [2] })
      const [variantId] = ids
      expect(await linesOf(id)).toEqual([])
      await change('damaged', { variantId, pieces: 1 })
      expect(await linesOf(id)).toEqual([['S', 1, 2]])
      expect((await setLevels([{ variantId, lowLevel: 1, seen: 2 }])).statusCode).toBe(200)
      expect(await linesOf(id)).toEqual([])
      expect((await setLevels([{ variantId, lowLevel: 9, seen: 1 }])).statusCode).toBe(200)
      expect(await linesOf(id)).toEqual([['S', 1, 9]])
      await change('received', { variantId, pieces: 8 })
      expect(await linesOf(id)).toEqual([])
    })

    it('leaves out a size that is no longer sold, and a product that is not in the shop', async () => {
      const { id } = await coat({ S: [0], M: [1] })
      const put = async (path: string, payload?: object) => {
        const answer = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}${path}`, payload })
        expect(answer.statusCode).toBe(200)
      }
      const markSmall = async (forSale: boolean) => {
        const product = await read(id)
        const [navy] = product.colours
        const [small, medium] = navy!.variants
        await put('', { ...product, colours: [{ ...navy, variants: [{ ...small, forSale }, medium] }] })
      }
      const both = [
        ['S', 0, 2],
        ['M', 1, 2],
      ]
      expect(await linesOf(id)).toEqual(both)
      await markSmall(false)
      expect(await linesOf(id)).toEqual(both.slice(1))
      await markSmall(true)
      expect(await linesOf(id)).toEqual(both)

      await put('/hide')
      expect(await linesOf(id)).toEqual([])
      await put('/show', { version: (await read(id)).version })
      expect(await linesOf(id)).toEqual(both)
    })

    it('comes in pages, and each variant stands on one of them', async () => {
      await coat({ S: [0], M: [0], L: [1], XL: [0] })
      await coat({ S: [1], M: [0], L: [1] })
      const { total, variants } = await list()
      expect(variants).toHaveLength(total)

      const pages: LowStock[] = []
      for (let page = 1; page <= Math.ceil(total / 3); page += 1) pages.push(await list(`?page=${page}&size=3`))
      expect(pages.flatMap(({ variants }) => variants)).toEqual(variants)
      expect(pages[1]).toMatchObject({ page: 2, size: 3, total })
      const beyond = await list(`?page=${Number.MAX_SAFE_INTEGER}&size=100`)
      expect(beyond).toMatchObject({ page: Number.MAX_SAFE_INTEGER, size: 100, total, variants: [] })
      expect(await list('')).toMatchObject({ page: 1, size: 24 })
      expect((await app.inject('/api/admin/ziwi/low-stock?page=0')).json()).toMatchObject({
        type: '/problems/wrong-value',
        fields: [{ field: 'page', code: 'too-small' }],
      })
    })
  })

  describe('the low level', () => {
    it('is 2 at the start, is set for several variants at once, and moves no piece', async () => {
      const { id, ids } = await coat({ S: [5], M: [0], L: [3] })
      const [small, medium, large] = ids
      const opened = await read(id)
      expect(opened.stock.map(({ lowLevel }) => lowLevel)).toEqual([2, 2, 2])
      const answer = await setLevels([
        { variantId: large, lowLevel: 0, seen: 2 },
        { variantId: small, lowLevel: 12, seen: 2 },
      ])

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual({
        lines: [
          { variantId: large, pieces: 3, promised: 0, lowLevel: 0 },
          { variantId: small, pieces: 5, promised: 0, lowLevel: 12 },
        ],
      })
      // No other part of the product changes, so a form that is open can still be saved.
      expect(await read(id)).toEqual({
        ...opened,
        stock: [
          { variantId: small, pieces: 5, promised: 0, lowLevel: 12 },
          { variantId: medium, pieces: 0, promised: 0, lowLevel: 2 },
          { variantId: large, pieces: 3, promised: 0, lowLevel: 0 },
        ],
      })
      const history = await app.inject(`/api/admin/ziwi/stock/${small}/history`)
      expect(history.json()).toMatchObject({ total: 1, lines: [{ reason: 'received', change: 5 }] })
    })

    it('is refused when it is not the one that was seen, at its field, and then none of them is written', async () => {
      const { id, ids } = await coat({ S: [0, 4], M: [0], L: [0, 6] })
      const answer = await setLevels([
        { variantId: ids[1], lowLevel: 7, seen: 2 },
        { variantId: randomUUID(), lowLevel: 7, seen: 2 },
        { variantId: ids[0], lowLevel: 7, seen: 2 },
        { variantId: ids[2], lowLevel: 7, seen: 2 },
      ])

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [
          { field: '/lines/1/variantId', code: 'unknown' },
          { field: '/lines/2/lowLevel', code: 'changed' },
          { field: '/lines/3/lowLevel', code: 'changed' },
        ],
      })
      expect((await read(id)).stock.map(({ lowLevel }) => lowLevel)).toEqual([4, 2, 6])
    })

    it('is refused for more lines than a product has variants', async () => {
      const answer = await setLevels(
        Array.from({ length: 5001 }, () => ({ variantId: randomUUID(), lowLevel: 1, seen: 2 })),
      )

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ fields: [{ field: '/lines', code: 'too-long' }] })
    })

    it('can be sent a second time when no answer came: it is there already, and nobody loses anything', async () => {
      const { ids } = await coat({ S: [0] })
      const lines = [{ variantId: ids[0], lowLevel: 5, seen: 2 }]
      for (const answer of [await setLevels(lines), await setLevels(lines)]) {
        expect(answer.statusCode).toBe(200)
        expect(answer.json()).toEqual({ lines: [{ variantId: ids[0], pieces: 0, promised: 0, lowLevel: 5 }] })
      }
    })

    it('says so when two people set it at the same moment: one is kept, the other one is refused', async () => {
      const { id, ids } = await coat({ S: [1] })
      const [variantId] = ids
      const hold = `SELECT id FROM stock WHERE variant_id = '${variantId}' FOR UPDATE`
      const [first, second] = await savesDuring(pool, hold, [
        () => setLevels([{ variantId, lowLevel: 8, seen: 2 }]),
        () => setLevels([{ variantId, lowLevel: 9, seen: 2 }]),
      ])

      expect([first!.statusCode, second!.statusCode]).toEqual([200, 409])
      expect(second!.json()).toMatchObject({ fields: [{ field: '/lines/0/lowLevel', code: 'changed' }] })
      expect((await read(id)).stock).toEqual([{ variantId, pieces: 1, promised: 0, lowLevel: 8 }])
    })

    it('and the pieces do not get in each other’s way at the same moment', async () => {
      const { id, ids } = await coat({ S: [1], M: [1] })
      const [small, medium] = ids
      const hold = `SELECT id FROM stock WHERE variant_id = '${ids.toSorted()[0]}' FOR UPDATE`
      await savesDuring<unknown>(pool, hold, [
        () => change('received', { variantId: small, pieces: 3 }, { variantId: medium, pieces: 3 }),
        () => setLevels([medium, small].map((variantId) => ({ variantId, lowLevel: 9, seen: 2 }))),
      ])

      expect((await read(id)).stock).toMatchObject([
        { pieces: 4, lowLevel: 9 },
        { pieces: 4, lowLevel: 9 },
      ])
    })

    it.each<[string, object, string, string]>([
      ['a level below 0', { lowLevel: -1 }, '/lines/1/lowLevel', 'too-small'],
      ['half a piece', { lowLevel: 1.5 }, '/lines/1/lowLevel', 'not-a-whole-number'],
      ['what a form sends for no number', { lowLevel: null }, '/lines/1/lowLevel', 'not-a-whole-number'],
      ['no level', { lowLevel: undefined }, '/lines/1/lowLevel', 'missing'],
      ['more pieces than a line holds', { lowLevel: LIMIT + 1 }, '/lines/1/lowLevel', 'too-large'],
      ['no word about what was seen', { seen: undefined }, '/lines/1/seen', 'missing'],
      ['a variant that is no id', { variantId: 'navy' }, '/lines/1/variantId', 'not-valid'],
    ])('refuses %s, at its field', async (_, wrong, field, code) => {
      const { id, ids } = await coat({ S: [0], M: [0] })
      const [first, second] = ids.map((variantId) => ({ variantId, lowLevel: 3, seen: 2 }))
      const answer = await setLevels([first, { ...second, ...wrong }])

      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
      expect((await read(id)).stock.map(({ lowLevel }) => lowLevel)).toEqual([2, 2])
    })

    it('needs at least one line', async () => {
      const answer = await setLevels([])
      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ fields: [{ field: '/lines', code: 'missing' }] })
    })
  })
})
