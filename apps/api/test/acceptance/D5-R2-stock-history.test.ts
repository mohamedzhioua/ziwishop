import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn, firstProduct, withWord } from '../../src/fill-in.js'
import { startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

interface Product {
  id: string
  stock: { variantId: string; pieces: number }[]
}

describe(
  'the stock of a variant at a place is the sum of its history, and each line has a reason',
  { tags: ['database'] },
  () => {
    const { url, pool } = useDatabase()
    let app: NestFastifyApplication
    let productId: string
    /** The six variants of one product. */
    let ids: string[]
    let products = 0

    const change = async (reason: string, ...lines: { variantId: string; pieces: number; seen?: number }[]) =>
      (await app.inject({ method: 'POST', url: '/api/admin/ziwi/stock/changes', payload: { reason, lines } }))
        .statusCode
    /** What staff see: the pieces of each variant, in the order of `ids`. */
    const shown = async () => {
      const { stock } = (await app.inject(`/api/admin/ziwi/products/${productId}`)).json<Product>()
      return ids.map((id) => stock.find(({ variantId }) => variantId === id)?.pieces)
    }
    /** What the lines of the history make when they are added up, in the same order. */
    const addedUp = async () => {
      const sums = 'SELECT variant_id, place_id, sum(change)::int AS pieces FROM stock_history GROUP BY 1, 2'
      const { rows } = await pool.query<{ variant_id: string; pieces: number }>(sums)
      return ids.map((id) => rows.find((row) => row.variant_id === id)?.pieces ?? 0)
    }
    /** The lines that say another number of pieces after them than all lines up to them make. */
    const wrongLines = async () => {
      const running = 'sum(change) OVER (PARTITION BY variant_id, place_id ORDER BY id)'
      const lines = `SELECT pieces_after, ${running} AS sum FROM stock_history`
      return (await pool.query<object>(`SELECT * FROM (${lines}) AS line WHERE pieces_after <> sum`)).rows
    }

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: url })
    })
    beforeEach(async () => {
      products += 1
      await fillIn(app, withWord(firstProduct, `N${products}`))
      productId = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>().products[0]!.id
      const { stock } = (await app.inject(`/api/admin/ziwi/products/${productId}`)).json<Product>()
      ids = stock.map(({ variantId }) => variantId)
      expect(stock.map(({ pieces }) => pieces)).toEqual([0, 0, 0, 0, 0, 0])
    })
    afterAll(() => app.close())

    it('five come in, a count finds three, and a second count finds one more: three lines make four', async () => {
      const [variantId] = ids as [string]
      expect(await change('received', { variantId, pieces: 5 })).toBe(200)
      expect(await change('counted', { variantId, seen: 5, pieces: 3 })).toBe(200)
      expect(await change('counted', { variantId, seen: 3, pieces: 4 })).toBe(200)

      const { rows } = await pool.query<object>(
        `SELECT change, pieces_after, reason, who, moment <= now() AND moment > now() - interval '1 minute' AS today
         FROM stock_history WHERE variant_id = $1 ORDER BY id`,
        [variantId],
      )
      // Nobody can sign in yet, so no line says who did it.
      expect(rows).toEqual([
        { change: 5, pieces_after: 5, reason: 'received', who: null, today: true },
        { change: -2, pieces_after: 3, reason: 'counted', who: null, today: true },
        { change: 1, pieces_after: 4, reason: 'counted', who: null, today: true },
      ])
      expect(await shown()).toEqual([4, 0, 0, 0, 0, 0])
      expect(await addedUp()).toEqual([4, 0, 0, 0, 0, 0])
    })

    it('whatever staff do with several variants at once, and also when they are refused', async () => {
      const each = (pieces: number, seen?: number) => ids.map((variantId) => ({ variantId, pieces, seen }))
      expect(await change('received', ...each(7))).toBe(200)
      expect(await change('damaged', ...each(2).slice(0, 3))).toBe(200)
      // The last three have more pieces than the first three, so this takes too many from some and is refused as a whole.
      expect(await change('damaged', ...each(6))).toBe(409)
      expect(await change('counted', ...each(9, 5))).toBe(409)
      expect(await change('counted', ...each(0, 5).slice(0, 2), ...each(8, 7).slice(4))).toBe(200)
      expect(await change('received', ...each(0))).toBe(400)

      expect(await shown()).toEqual([0, 0, 5, 7, 8, 8])
      expect(await addedUp()).toEqual([0, 0, 5, 7, 8, 8])
      expect(await wrongLines()).toEqual([])
    })

    it('also when many people change the same variants at the same moment', async () => {
      // Whoever waits too long hears "please try again in a moment" (503), and nothing of it was kept. Staff would do that.
      const again = async (...what: Parameters<typeof change>): Promise<number> => {
        const status = await change(...what)
        return status === 503 ? again(...what) : status
      }
      await change('received', ...ids.map((variantId) => ({ variantId, pieces: 4 })))
      const answers = await Promise.all(
        Array.from({ length: 24 }, (_, at) => {
          const order = at % 2 === 0 ? ids : ids.toReversed()
          if (at % 3 === 0) return again('counted', ...order.map((variantId) => ({ variantId, seen: 4, pieces: at })))
          return again(at % 3 === 1 ? 'received' : 'damaged', ...order.map((variantId) => ({ variantId, pieces: 3 })))
        }),
      )

      expect(answers.filter((status) => status !== 200 && status !== 409)).toEqual([])
      expect(await shown()).toEqual(await addedUp())
      expect(await wrongLines()).toEqual([])
      // Each action is kept as a whole or not at all, so all six have the same number.
      expect(new Set(await shown()).size).toBe(1)
    })
  },
)
