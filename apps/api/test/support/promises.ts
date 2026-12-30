import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import { expect } from 'vitest'
import { Database, type Transaction } from '../../src/database/database.js'
import { StockService } from '../../src/modules/stock/stock.service.js'
import { Refusal } from '../../src/problem-details.js'

export interface Asked {
  variantId: string
  pieces: number
}

/** What a checkout says when a piece is not free. Nothing of its transaction is kept. */
export const notEnough = (...variantIds: string[]) =>
  new Refusal(variantIds.map((field) => ({ field, code: 'not-enough' })))

/** So many minutes from now. */
export const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000)

/**
 * What the bag and the order do with promises, without a bag and without an order: each is one save, and is refused as a whole when a
 * piece is missing. `work` runs before that save is kept.
 */
export function promisesIn(app: NestFastifyApplication) {
  const stock = app.get(StockService, { strict: false })
  const save = async (act: (tx: Transaction) => Promise<string[]>, work?: () => Promise<void>) =>
    await app.get(Database).save('', async (tx) => {
      const missing = await act(tx)
      if (missing.length > 0) throw notEnough(...missing)
      await work?.()
    })
  return {
    stock,
    open: (bag: string, lines: Asked[], until = inMinutes(15)) => save((tx) => stock.promise(bag, lines, until, tx)),
    buy: (bag: string, order: string, lines: Asked[], work?: () => Promise<void>) =>
      save((tx) => stock.handOver(bag, order, lines, tx), work),
    leave: (holder: string) =>
      save(async (tx) => {
        await stock.free(holder, tx)
        return []
      }),
  }
}

/** Every row of a promise, in the order of the pieces, and whether it has an end. */
export async function rowsOf(pool: Pool, holder: string) {
  const rows = `SELECT variant_id AS "variantId", pieces, until IS NOT NULL AS ends FROM promised_pieces
    WHERE holder = $1 ORDER BY pieces`
  return (await pool.query<Asked & { ends: boolean }>(rows, [holder])).rows
}

/** As if so much time had gone by that the promises of this holder are over. The clock is that of the API, as everywhere. */
export const letItRunOut = (pool: Pool, holder: string) =>
  pool.query('UPDATE promised_pieces SET until = $2 WHERE holder = $1', [holder, new Date(Date.now() - 1_000)])

/** The number of each stock line is what its rows add up to. */
export async function expectSums(pool: Pool) {
  const wrong = `SELECT variant_id, promised, coalesce(sum(held.pieces), 0)::int AS rows FROM stock
    LEFT JOIN promised_pieces AS held USING (variant_id, place_id)
    GROUP BY variant_id, place_id, promised HAVING promised <> coalesce(sum(held.pieces), 0)`
  expect((await pool.query<object>(wrong)).rows).toEqual([])
}

/**
 * Takes away the check of the table that no more pieces are promised than there are. Without it, only our statements keep a
 * piece from being promised twice. Another rule has nearly the same name (`stock_promised_not_null`), so it is told apart.
 */
export async function withoutItsCheck(pool: Pool) {
  const check = `SELECT conname FROM pg_constraint
    WHERE conrelid = 'stock'::regclass AND contype = 'c' AND conname LIKE 'stock_promised%'`
  const { rows } = await pool.query<{ conname: string }>(check)
  expect(rows).toHaveLength(1)
  await pool.query(`ALTER TABLE stock DROP CONSTRAINT ${rows[0]!.conname}`)
}
