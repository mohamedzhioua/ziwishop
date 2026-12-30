import { Injectable } from '@nestjs/common'
import { param } from '@prisma/orm-postgres/runtime'
import { Database, type Transaction } from '../../database/database.js'
import type { StockReason } from './answers.js'
import { MOST_PIECES } from './pieces.js'

/** A part of a statement: a value, or something to work out from the columns of the stock line. */
type Part = Parameters<Transaction['raw']['sql']>[1]

const int = (number: number) => param(number, { codecId: 'pg/int4@1' })

/** The only code that reads or writes the tables of the stock. There is one place, so nobody has to name it. */
@Injectable()
export class StockRepository {
  constructor(private readonly database: Database) {}

  /** The stock lines of these variants, in no order. */
  async lines(variantIds: string[], tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Stock.where((line) => line.variantId.in(variantIds))
      .select('variantId', 'pieces', 'lowLevel')
      .all()
  }

  /**
   * One page of the lines with fewer pieces than their low level, and how many there are in all. The fewest pieces come
   * first. `leftOut` are the variants that do not count.
   */
  async low(leftOut: string[], page: number, size: number) {
    const { client } = this.database
    const { sql } = client.raw
    // One value, however many ids there are: a question takes at most 65,535 values. `NOT IN (SELECT ...)` puts them into a
    // table in memory first. With `<> ALL` each line would be compared with each id: seconds instead of a moment.
    const ids = param(`{${leftOut.join(',')}}`, { codecId: 'pg/text@1' })
    const low = sql`pieces < low_level AND variant_id NOT IN (SELECT unnest(CAST(${ids} AS uuid[])))`.returns(
      'pg/bool@1',
    )
    const count = sql`SELECT count(*)::int AS total FROM stock WHERE ${low}`.returnsRow({ total: 'pg/int4@1' })
    const [{ total }] = (await client.query(count.build())) as [{ total: number }]
    const before = (page - 1) * size
    // A page beyond the end has nothing. Its number may be too large for the database.
    if (before >= total) return { total, lines: [] }
    const lines = sql`
      SELECT variant_id AS "variantId", pieces, low_level AS "lowLevel" FROM stock WHERE ${low}
      ORDER BY pieces, variant_id LIMIT ${int(size)} OFFSET ${int(before)}`.returnsRow({
      variantId: 'pg/uuid@1',
      pieces: 'pg/int4@1',
      lowLevel: 'pg/int4@1',
    })
    return { total, lines: await client.query(lines.build()) }
  }

  /** Writes a line with 0 pieces for each of these variants that has none. */
  async addLines(variantIds: string[], tx: Transaction): Promise<void> {
    const known = new Set((await this.lines(variantIds, tx)).map(({ variantId }) => variantId))
    const added = variantIds.filter((id) => !known.has(id))
    if (added.length === 0) return
    const place = await tx.orm.public.StockPlace.select('id').first()
    await tx.orm.public.Stock.createAll(added.map((variantId) => ({ variantId, placeId: place!.id })))
  }

  /**
   * Puts a low level in the place of the one that somebody saw. False: another one is there by now. When that is the new one
   * already, nobody loses anything.
   */
  async setLowLevel(variantId: string, seen: number, lowLevel: number, tx: Transaction): Promise<boolean> {
    const changed = await tx.orm.public.Stock.where({ variantId })
      .where((line) => line.lowLevel.in([seen, lowLevel]))
      .updateAndCount({ lowLevel })
    return changed === 1
  }

  /** Adds pieces, or takes them when the number is below zero. False: too few would be left, or too many. */
  async add(variantId: string, pieces: number, reason: StockReason, tx: Transaction): Promise<boolean> {
    const { sql } = tx.raw
    const sum = sql`pieces + ${int(pieces)}`.returns('pg/int4@1')
    return await this.change(variantId, sum, sql`${sum} BETWEEN 0 AND ${int(MOST_PIECES)}`, reason, tx)
  }

  /** Puts a number in the place of the one that somebody saw. False: that one is not there any more. */
  async set(variantId: string, seen: number, pieces: number, reason: StockReason, tx: Transaction) {
    return await this.change(variantId, int(pieces), tx.raw.sql`pieces = ${int(seen)}`, reason, tx)
  }

  /**
   * The same for many variants in one statement: a file may have ten thousand. It takes their lines in the order of their ids,
   * as every change does, so two of them wait in line, never for each other. Gives back those whose number still was `seen`.
   */
  async setEach(
    lines: { variantId: string; seen: number; pieces: number }[],
    reason: StockReason,
    tx: Transaction,
  ): Promise<Set<string>> {
    // One value, however many lines there are: a question takes at most 65,535 values.
    const sent = param(JSON.stringify(lines), { codecId: 'pg/text@1' })
    const statement = tx.raw.sql`
      WITH sent AS MATERIALIZED (
        SELECT * FROM jsonb_to_recordset(CAST(${sent} AS jsonb)) AS line ("variantId" uuid, seen int, pieces int)
      ), held AS MATERIALIZED (
        SELECT variant_id FROM stock
        WHERE variant_id IN (SELECT "variantId" FROM sent) AND place_id = (SELECT id FROM stock_place)
        ORDER BY variant_id FOR UPDATE
      ), changed AS (
        UPDATE stock SET pieces = sent.pieces
        FROM sent JOIN held ON held.variant_id = sent."variantId"
        WHERE stock.variant_id = held.variant_id AND stock.place_id = (SELECT id FROM stock_place)
          AND stock.pieces = sent.seen
        RETURNING stock.variant_id, stock.place_id, old.pieces AS before, new.pieces AS after
      ), line AS (
        INSERT INTO stock_history (variant_id, place_id, change, pieces_after, reason)
        SELECT variant_id, place_id, after - before, after, ${param(reason, { codecId: 'pg/text@1' })}
        FROM changed WHERE after <> before ORDER BY variant_id
      )
      SELECT variant_id AS id FROM changed`.returnsRow({ id: 'pg/uuid@1' })
    return new Set((await tx.query(statement.build())).map(({ id }) => id))
  }

  /**
   * Changes the number and writes its line of the history, in one statement (docs/architecture/order-and-stock.md, part 3).
   * When the number stays as it was, there is no line to write. False: the condition does not hold, or the variant has no
   * stock line. Then nothing was changed.
   */
  private async change(
    variantId: string,
    pieces: Part,
    condition: ReturnType<Transaction['raw']['sql']>,
    reason: StockReason,
    tx: Transaction,
  ): Promise<boolean> {
    const statement = tx.raw.sql`
      WITH changed AS (
        UPDATE stock SET pieces = ${pieces}
        WHERE variant_id = ${param(variantId, { codecId: 'pg/uuid@1' })} AND place_id = (SELECT id FROM stock_place)
          AND ${condition.returns('pg/bool@1')}
        RETURNING variant_id, place_id, old.pieces AS before, new.pieces AS after
      ), line AS (
        INSERT INTO stock_history (variant_id, place_id, change, pieces_after, reason)
        SELECT variant_id, place_id, after - before, after, ${param(reason, { codecId: 'pg/text@1' })}
        FROM changed WHERE after <> before
      )
      SELECT after AS pieces FROM changed`.returnsRow({ pieces: 'pg/int4@1' })
    return (await tx.query(statement.build())).length === 1
  }

  /** One page of what happened to a variant, the newest line first, and how many lines there are in all. */
  async history(variantId: string, page: number, size: number) {
    const all = this.database.client.orm.public.StockHistory.where({ variantId })
    const { total } = await all.aggregate((lines) => ({ total: lines.count() }))
    const before = (page - 1) * size
    // A page beyond the end has nothing. Its number may be too large for the database.
    if (before >= total) return { total, lines: [] }
    const lines = await all
      .select('moment', 'reason', 'change', 'piecesAfter')
      .orderBy((line) => line.id.desc())
      .limit(size)
      .offset(before)
      .all()
    return { total, lines }
  }
}
