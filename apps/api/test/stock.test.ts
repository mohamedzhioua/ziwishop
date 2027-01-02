import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Database } from '../src/database/database.js'
import { fillIn } from '../src/fill-in.js'
import { StockService } from '../src/modules/stock/stock.service.js'
import { inEachCurrency, plainProduct, priceList, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { whileItWaits, withoutHurry } from './support/meeting.js'

interface Line {
  variantId: string
  pieces: number
  lowLevel: number
}
interface Product {
  id: string
  version: number
  texts: object[]
  colours: { texts: object[]; variants: { id: string; sizeId: string }[] }[]
  stock: Line[]
}
interface History {
  page: number
  size: number
  total: number
  lines: { moment: string; reason: string; change: number; piecesAfter: number }[]
}

const LIMIT = 1_000_000
/** One line more than a product can have variants: 50 colours in 100 sizes. */
const tooMany = (line: object) => Array.from({ length: 5001 }, () => ({ variantId: randomUUID(), ...line }))
/** Nobody sets a low level or promises a piece here, so each line has what it began with. */
const [promised, lowLevel] = [0, 2]

// That the numbers and the history never differ is the test D5-R2-stock-history.
describe('the stock', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let coats = 0

  const read = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
  const change = (reason: string, lines: unknown) =>
    app.inject({ method: 'POST', url: '/api/admin/ziwi/stock/changes', payload: { reason, lines } })
  const history = async (variantId: string, query = '') =>
    (await app.inject(`/api/admin/ziwi/stock/${variantId}/history${query}`)).json<History>()

  /** A new coat in one colour, with so many pieces in each of these sizes. Gives back its id and those of its variants. */
  async function coat(pieces: Partial<Record<'S' | 'M' | 'L' | 'XL', number>>) {
    coats += 1
    const prices = inEachCurrency(5900)
    const variants = Object.keys(pieces).map((size) => ({ size, code: `COAT-${coats}-${size}`, prices }))
    const colours = [{ texts: { en: { name: 'Navy' } }, variants }]
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours }))
    const { id } = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>().products[0]!
    const ids = (await read(id)).stock.map(({ variantId }) => variantId)
    const came = Object.values(pieces).flatMap((pieces, at) => (pieces > 0 ? [{ variantId: ids[at]!, pieces }] : []))
    if (came.length > 0) expect((await change('received', came)).statusCode).toBe(200)
    return { id, ids: ids as [string, string, string] }
  }
  const piecesOf = async (id: string) => (await read(id)).stock.map(({ pieces }) => pieces)

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  afterAll(() => app.close())

  it('takes a delivery in several sizes as one action, and answers with what is there now', async () => {
    const { id, ids } = await coat({ S: 0, M: 2, L: 1 })
    const [small, medium, large] = ids
    const answer = await change('received', [
      { variantId: large, pieces: 4 },
      { variantId: small, pieces: 10 },
    ])

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      lines: [
        { variantId: large, pieces: 5, promised, lowLevel },
        { variantId: small, pieces: 10, promised, lowLevel },
      ],
    })
    expect(await piecesOf(id)).toEqual([10, 2, 5])
    expect((await history(medium)).total).toBe(1)
  })

  it('adds both numbers when one action names a variant twice', async () => {
    const { id, ids } = await coat({ S: 1 })
    const [variantId] = ids
    const answer = await change('received', [
      { variantId, pieces: 2 },
      { variantId, pieces: 3 },
    ])

    expect(answer.statusCode).toBe(200)
    const now = { variantId, pieces: 6, promised, lowLevel }
    expect(answer.json()).toEqual({ lines: [now, now] })
    expect(await piecesOf(id)).toEqual([6])
    expect((await history(variantId)).lines.map(({ piecesAfter }) => piecesAfter)).toEqual([6, expect.any(Number), 1])
  })

  it('knows an id in capital letters too, and answers with that variant', async () => {
    const { id, ids } = await coat({ S: 1 })
    const [variantId] = ids
    const answer = await change('received', [{ variantId: variantId.toUpperCase(), pieces: 2 }])

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({ lines: [{ variantId, pieces: 3, promised, lowLevel }] })
    expect(await piecesOf(id)).toEqual([3])
  })

  it('is no save of the product: its version stays, so a form that is open can still be saved', async () => {
    const { id, ids } = await coat({ S: 3 })
    const opened = await read(id)
    await change('damaged', [{ variantId: ids[0], pieces: 1 }])

    expect(await read(id)).toEqual({ ...opened, stock: [{ variantId: ids[0], pieces: 2, promised, lowLevel }] })
    const answer = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}`, payload: opened })
    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toMatchObject({ version: opened.version + 1, stock: [{ pieces: 2 }] })
  })

  it('has a line for a size from its first save on, with 0 pieces, and a later save leaves its pieces alone', async () => {
    const { id, ids } = await coat({ S: 3 })
    const opened = await read(id)
    const { sizes } = (await app.inject('/api/admin/ziwi/sizes')).json<{ sizes: { id: string; name: string }[] }>()
    const large = { sizeId: sizes.find(({ name }) => name === 'L')!.id, code: `ADDED-${coats}` }
    const save = async ({ version, texts }: Product, colours: object[]) => {
      const payload = { version, texts, colours }
      const answer = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}`, payload })
      expect(answer.statusCode).toBe(200)
      return answer.json<Product>()
    }
    const [navy] = opened.colours
    const variants = [...navy!.variants, { ...large, prices: priceList(5900) }]
    const saved = await save(opened, [{ ...navy, variants }])

    const added = saved.colours[0]!.variants.find(({ sizeId }) => sizeId === large.sizeId)!.id
    const stock = [
      { variantId: ids[0], pieces: 3, promised, lowLevel },
      { variantId: added, pieces: 0, promised, lowLevel },
    ]
    expect(saved.stock).toEqual(stock)
    expect((await history(added)).lines).toEqual([])
    expect((await save(saved, saved.colours)).stock).toEqual(stock)
    expect(await read(id)).toMatchObject({ stock })
  })

  it('stays when a size is no longer sold: its pieces are still there, and staff can change them', async () => {
    const { id, ids } = await coat({ S: 3 })
    const opened = await read(id)
    const gone = opened.colours[0]!.variants.map((variant) => ({ ...variant, forSale: false }))
    const payload = { ...opened, colours: [{ ...opened.colours[0], variants: gone }] }
    const answer = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}`, payload })

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toMatchObject({ colours: [{ variants: gone }], stock: [{ variantId: ids[0], pieces: 3 }] })
    expect((await change('damaged', [{ variantId: ids[0], pieces: 2 }])).statusCode).toBe(200)
    expect(await piecesOf(id)).toEqual([1])
    expect((await history(ids[0])).total).toBe(2)
  })

  describe('counted', () => {
    it('is refused when the number is not the one that was seen, and says so at the number', async () => {
      const { id, ids } = await coat({ S: 5 })
      const answer = await change('counted', [{ variantId: ids[0], seen: 4, pieces: 9 }])

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [{ field: '/lines/0/pieces', code: 'changed' }],
      })
      expect(await piecesOf(id)).toEqual([5])
      expect((await history(ids[0])).total).toBe(1)
    })

    it('writes no line and is not refused when it finds the number that was seen', async () => {
      const { id, ids } = await coat({ S: 5, M: 0 })
      const lines = [
        { variantId: ids[0], seen: 5, pieces: 5 },
        { variantId: ids[1], seen: 0, pieces: 0 },
      ]
      // Twice: a double click does no harm either.
      for (const answer of [await change('counted', lines), await change('counted', lines)]) {
        expect(answer.statusCode).toBe(200)
        expect(answer.json()).toEqual({
          lines: lines.map(({ variantId, pieces }) => ({ variantId, pieces, promised, lowLevel })),
        })
      }

      expect(await piecesOf(id)).toEqual([5, 0])
      expect((await history(ids[0])).total).toBe(1)
      expect((await history(ids[1])).total).toBe(0)
    })

    it('is refused when the same one comes a second time, because the first one has changed the number', async () => {
      const { id, ids } = await coat({ S: 5 })
      const lines = [{ variantId: ids[0], seen: 5, pieces: 3 }]
      expect((await change('counted', lines)).statusCode).toBe(200)
      const second = await change('counted', lines)

      expect(second.statusCode).toBe(409)
      expect(second.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'changed' }] })
      expect(await piecesOf(id)).toEqual([3])
    })
  })

  it('never goes below zero: more damaged pieces than there are is refused, and all of them is not', async () => {
    const { id, ids } = await coat({ S: 5 })
    const tooMany = await change('damaged', [{ variantId: ids[0], pieces: 6 }])

    expect(tooMany.statusCode).toBe(409)
    expect(tooMany.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/lines/0/pieces', code: 'not-enough' }],
    })
    expect(await piecesOf(id)).toEqual([5])
    expect((await change('damaged', [{ variantId: ids[0], pieces: 5 }])).statusCode).toBe(200)
    expect(await piecesOf(id)).toEqual([0])
  })

  it('never grows beyond what its column holds', async () => {
    const { id, ids } = await coat({ S: LIMIT - 1 })
    const [variantId] = ids
    const tooMany = await change('received', [{ variantId, pieces: 2 }])

    expect(tooMany.statusCode).toBe(409)
    expect(tooMany.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'too-large' }] })
    expect(await piecesOf(id)).toEqual([LIMIT - 1])
    expect((await change('received', [{ variantId, pieces: 1 }])).statusCode).toBe(200)
    expect((await change('received', [{ variantId, pieces: LIMIT }])).statusCode).toBe(409)
    expect(await piecesOf(id)).toEqual([LIMIT])
  })

  it('takes several variants together or none of them, and names each one that is refused', async () => {
    const { id, ids } = await coat({ S: 1, M: 5, L: 2 })
    const [small, medium, large] = ids
    const nobody = randomUUID()
    const damaged = await change('damaged', [
      { variantId: large, pieces: 3 },
      { variantId: medium, pieces: 3 },
      { variantId: nobody, pieces: 3 },
      { variantId: small, pieces: 3 },
    ])
    const counted = await change('counted', [
      { variantId: medium, seen: 5, pieces: 6 },
      { variantId: small, seen: 2, pieces: 6 },
      { variantId: large, seen: 3, pieces: 6 },
    ])

    expect(damaged.statusCode).toBe(409)
    expect(damaged.json()).toMatchObject({
      fields: [
        { field: '/lines/0/pieces', code: 'not-enough' },
        { field: '/lines/2/variantId', code: 'unknown' },
        { field: '/lines/3/pieces', code: 'not-enough' },
      ],
    })
    expect(counted.statusCode).toBe(409)
    expect(counted.json()).toMatchObject({
      fields: [
        { field: '/lines/1/pieces', code: 'changed' },
        { field: '/lines/2/pieces', code: 'changed' },
      ],
    })
    expect(await piecesOf(id)).toEqual([1, 5, 2])
  })

  it.each<[string, string, object, string, string]>([
    ['0 pieces that came', 'received', { pieces: 0 }, '/lines/1/pieces', 'too-small'],
    ['0 pieces that are damaged', 'damaged', { pieces: 0 }, '/lines/1/pieces', 'too-small'],
    ['fewer than 0 pieces', 'received', { pieces: -1 }, '/lines/1/pieces', 'too-small'],
    ['a count below 0', 'counted', { pieces: -1 }, '/lines/1/pieces', 'too-small'],
    ['half a piece', 'received', { pieces: 1.5 }, '/lines/1/pieces', 'not-a-whole-number'],
    ['a text', 'counted', { pieces: '5' }, '/lines/1/pieces', 'not-a-whole-number'],
    [
      'what a form sends for a text that is no number',
      'received',
      { pieces: null },
      '/lines/1/pieces',
      'not-a-whole-number',
    ],
    ['no number', 'damaged', { pieces: undefined }, '/lines/1/pieces', 'missing'],
    ['more pieces than a line holds', 'received', { pieces: LIMIT + 1 }, '/lines/1/pieces', 'too-large'],
    ['more digits than a number can hold', 'counted', { pieces: 1e22 }, '/lines/1/pieces', 'too-large'],
    ['a count that does not say what was seen', 'counted', { seen: undefined }, '/lines/1/seen', 'missing'],
    ['a variant that is no id', 'received', { variantId: 'navy' }, '/lines/1/variantId', 'not-valid'],
    ['a reason that is not on the list', 'stolen', {}, '/reason', 'unknown'],
    ['a reason that no route takes yet', 'imported', {}, '/reason', 'unknown'],
  ])('refuses %s, at its field', async (_, reason, wrong, field, code) => {
    const { id, ids } = await coat({ S: 4, M: 4 })
    const answer = await change(reason, [
      { variantId: ids[0], seen: 4, pieces: 1 },
      { variantId: ids[1], seen: 4, pieces: 1, ...wrong },
    ])

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
    expect(await piecesOf(id)).toEqual([4, 4])
  })

  it.each([
    ['no line', { reason: 'received', lines: [] }, '/lines', 'missing'],
    ['no word about the lines', { reason: 'received' }, '/lines', 'not-valid'],
    ['no reason', { lines: [{ variantId: randomUUID(), pieces: 1 }] }, '/reason', 'missing'],
    [
      'more lines than a product has variants',
      { reason: 'received', lines: tooMany({ pieces: 1 }) },
      '/lines',
      'too-long',
    ],
    ['a count of so many', { reason: 'counted', lines: tooMany({ pieces: 1, seen: 1 }) }, '/lines', 'too-long'],
  ])('refuses %s', async (_, payload, field, code) => {
    const answer = await app.inject({ method: 'POST', url: '/api/admin/ziwi/stock/changes', payload })

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field, code }] })
  })

  describe('changed by two people at the same moment', () => {
    /** Somebody else holds the stock line of this variant, and lets go only when each of these waits. So they meet. */
    async function whileHeld(variantId: string, changes: [string, unknown][], look?: () => Promise<void>) {
      const other = await pool.connect()
      return await withoutHurry(async () => {
        await other.query('BEGIN')
        await other.query('SELECT id FROM stock WHERE variant_id = $1 FOR UPDATE', [variantId])
        const answers = changes.map(([reason, lines]) => change(reason, lines))
        const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000 }).toBe(changes.length)
        await look?.()
        await other.query('COMMIT')
        return await Promise.all(answers)
      }).finally(() => other.release(true))
    }
    const inOrder = (answers: { statusCode: number }[]) => answers.map(({ statusCode }) => statusCode).sort()

    it('counts both when both add pieces', async () => {
      const { id, ids } = await coat({ S: 1 })
      const [variantId] = ids
      const answers = await whileHeld(variantId, [
        ['received', [{ variantId, pieces: 5 }]],
        ['received', [{ variantId, pieces: 7 }]],
      ])

      expect(inOrder(answers)).toEqual([200, 200])
      expect(await piecesOf(id)).toEqual([13])
      const { lines } = await history(variantId)
      expect(lines.map(({ piecesAfter }) => piecesAfter)).toEqual([13, 13 - lines[0]!.change, 1])
    })

    it('gives the last piece to one of the two who take it', async () => {
      const { id, ids } = await coat({ S: 1 })
      const [variantId] = ids
      const lines = [{ variantId, pieces: 1 }]
      const answers = await whileHeld(variantId, [
        ['damaged', lines],
        ['damaged', lines],
      ])

      expect(inOrder(answers)).toEqual([200, 409])
      const refused = answers.find(({ statusCode }) => statusCode === 409)!
      expect(refused.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'not-enough' }] })
      expect(await piecesOf(id)).toEqual([0])
    })

    it('keeps one of two counts that saw the same number', async () => {
      const { id, ids } = await coat({ S: 3 })
      const [variantId] = ids
      const answers = await whileHeld(variantId, [
        ['counted', [{ variantId, seen: 3, pieces: 8 }]],
        ['counted', [{ variantId, seen: 3, pieces: 9 }]],
      ])

      expect(inOrder(answers)).toEqual([200, 409])
      const [kept, refused] = answers.toSorted((a, b) => a.statusCode - b.statusCode)
      expect(refused!.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'changed' }] })
      expect(await piecesOf(id)).toEqual(kept!.json<{ lines: Line[] }>().lines.map(({ pieces }) => pieces))
    })

    it('never in a circle: the variants come in the order of their ids, whatever order they are sent in', async () => {
      const { ids } = await coat({ S: 0, M: 0, L: 0 })
      const [first, , last] = ids.toSorted() as [string, string, string]
      const lines = [first, last].map((variantId) => ({ variantId, pieces: 1 }))
      // The last one is held. A change that brings it first and waits there would leave the first one free.
      const isFree = 'SELECT id FROM stock WHERE variant_id = $1 FOR UPDATE SKIP LOCKED'
      const [answer] = await whileHeld(last, [['received', lines.toReversed()]], async () => {
        expect((await pool.query(isFree, [first])).rowCount).toBe(0)
      })

      expect(answer!.statusCode).toBe(200)
    })

    it('also when a file changes them all in one statement', async () => {
      const { ids } = await coat({ S: 0, M: 0, L: 0 })
      const [first, , last] = ids.toSorted() as [string, string, string]
      // Written again, the line of the first one lies behind the others in the table. That is the order of a question without one.
      await pool.query('UPDATE stock SET low_level = low_level + 1 WHERE variant_id = $1', [first])
      const lines = [last, first].map((variantId) => ({ variantId, seen: 0, pieces: 1 }))
      const refused = await whileItWaits(
        pool,
        `SELECT id FROM stock WHERE variant_id = '${last}' FOR UPDATE`,
        () => app.get(Database).save('', (tx) => app.get(StockService).import(lines, tx)),
        async () => {
          const isFree = 'SELECT id FROM stock WHERE variant_id = $1 FOR UPDATE SKIP LOCKED'
          expect((await pool.query(isFree, [first])).rowCount).toBe(0)
        },
      )

      expect(refused).toEqual([])
    })
  })

  describe('and its history', () => {
    it('comes in pages, the newest line first', async () => {
      const { ids } = await coat({ S: 5, M: 1 })
      const [variantId] = ids
      await change('damaged', [{ variantId, pieces: 1 }])
      await change('counted', [{ variantId, seen: 4, pieces: 6 }])
      const lines = [
        { reason: 'counted', change: 2, piecesAfter: 6 },
        { reason: 'damaged', change: -1, piecesAfter: 4 },
        { reason: 'received', change: 5, piecesAfter: 5 },
      ].map((line) => ({ moment: expect.any(String) as string, ...line }))

      expect(await history(variantId)).toEqual({ page: 1, size: 24, total: 3, lines })
      expect(await history(variantId, '?page=2&size=2')).toEqual({ page: 2, size: 2, total: 3, lines: lines.slice(2) })
      const beyond = await history(variantId, `?page=${Number.MAX_SAFE_INTEGER}&size=100`)
      expect(beyond).toEqual({ page: Number.MAX_SAFE_INTEGER, size: 100, total: 3, lines: [] })
      const { moment } = (await history(variantId)).lines[0]!
      expect(Math.abs(Date.now() - Date.parse(moment))).toBeLessThan(60_000)
    })

    it('says that no variant has this id, and names what is wrong in the question', async () => {
      const ask = (path: string) => app.inject(`/api/admin/ziwi/stock/${path}`)
      const nobody = await ask(`${randomUUID()}/history`)

      expect(nobody.statusCode).toBe(404)
      expect(nobody.json()).toMatchObject({ type: 'about:blank', status: 404 })
      expect((await ask('navy/history')).json()).toMatchObject({ fields: [{ field: 'variantId', code: 'not-valid' }] })
      expect((await ask(`${randomUUID()}/history?size=101`)).json()).toMatchObject({
        fields: [{ field: 'size', code: 'too-large' }],
      })
    })
  })
})
