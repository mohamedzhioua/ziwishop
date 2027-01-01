import { Injectable } from '@nestjs/common'
import { param } from '@prisma/orm-postgres/runtime'
import { Database, type Transaction } from '../../database/database.js'
import type { StockReason } from './answers.js'
import { MOST_PIECES } from './pieces.js'

const int = (number: number) => param(number, { codecId: 'pg/int4@1' })
const uuid = (id: string) => param(id, { codecId: 'pg/uuid@1' })
const time = (moment: Date | null) => param(moment, { codecId: 'pg/timestamptz-date@1' })
/**
 * Ids for `IN (SELECT ...)`. They are one value, however many there are: a question takes at most 65,535 values. `SELECT` puts
 * them into a table in memory first. With `<> ALL` each line would be compared with each id: seconds instead of a moment.
 */
const uuids = (sql: Transaction['raw']['sql'], ids: string[]) =>
  sql`SELECT unnest(CAST(${param(`{${ids.join(',')}}`, { codecId: 'pg/text@1' })} AS uuid[]))`.returns('pg/uuid@1')

/** A variant whose number was not set, and why. */
export interface NotSet {
  variantId: string
  code: 'changed' | 'promised'
}

/** The only code that reads or writes the tables of the stock. There is one place, so nobody has to name it. */
@Injectable()
export class StockRepository {
  constructor(private readonly database: Database) {}

  /** The stock lines of these variants, in no order. */
  async lines(variantIds: string[], tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Stock.where((line) => line.variantId.in(variantIds))
      .select('variantId', 'pieces', 'promised', 'lowLevel')
      .all()
  }

  /**
   * One page of the lines with fewer free pieces than their low level, and how many there are in all. The fewest free
   * pieces come first. `leftOut` are the variants that do not count.
   */
  async low(leftOut: string[], page: number, size: number) {
    const { client } = this.database
    const { sql } = client.raw
    const low = sql`pieces - promised < low_level AND variant_id NOT IN (${uuids(sql, leftOut)})`.returns('pg/bool@1')
    const count = sql`SELECT count(*)::int AS total FROM stock WHERE ${low}`.returnsRow({ total: 'pg/int4@1' })
    const [{ total }] = (await client.query(count.build())) as [{ total: number }]
    const before = (page - 1) * size
    // A page beyond the end has nothing. Its number may be too large for the database.
    if (before >= total) return { total, lines: [] }
    const lines = sql`
      SELECT variant_id AS "variantId", pieces, promised, low_level AS "lowLevel" FROM stock WHERE ${low}
      ORDER BY pieces - promised, variant_id LIMIT ${int(size)} OFFSET ${int(before)}`.returnsRow({
      variantId: 'pg/uuid@1',
      pieces: 'pg/int4@1',
      promised: 'pg/int4@1',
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

  /**
   * Adds pieces, or takes them when the number is below zero, and writes the line of the history in the same statement
   * (docs/architecture/order-and-stock.md, part 3). False: fewer would be left than are promised, or too many would be there,
   * or the variant has no stock line. Then nothing was changed.
   */
  async add(variantId: string, pieces: number, reason: StockReason, tx: Transaction): Promise<boolean> {
    const statement = tx.raw.sql`
      WITH changed AS (
        UPDATE stock SET pieces = pieces + ${int(pieces)}
        WHERE variant_id = ${uuid(variantId)} AND place_id = (SELECT id FROM stock_place)
          AND pieces + ${int(pieces)} BETWEEN promised AND ${int(MOST_PIECES)}
        RETURNING variant_id, place_id, old.pieces AS before, new.pieces AS after
      ), line AS (
        INSERT INTO stock_history (variant_id, place_id, change, pieces_after, reason)
        SELECT variant_id, place_id, after - before, after, ${param(reason, { codecId: 'pg/text@1' })}
        FROM changed WHERE after <> before
      )
      SELECT after AS pieces FROM changed`.returnsRow({ pieces: 'pg/int4@1' })
    return (await tx.query(statement.build())).length === 1
  }

  /**
   * Puts for each variant a number in the place of the one that somebody saw, and writes the history, in one statement: a file
   * may have ten thousand. Gives back those that were not changed, and why: another number is there by now, or no line at all,
   * or more pieces than the new number are promised. The stock lines are held, by a statement before this one: held in this
   * one, PostgreSQL would check the new line with the promises from before the wait, and end a right count with an error.
   */
  async setEach(
    lines: { variantId: string; seen: number; pieces: number }[],
    reason: StockReason,
    tx: Transaction,
  ): Promise<NotSet[]> {
    // One value, however many lines there are: a question takes at most 65,535 values.
    const sent = param(JSON.stringify(lines), { codecId: 'pg/text@1' })
    const statement = tx.raw.sql`
      WITH judged AS MATERIALIZED (
        SELECT "variantId" AS variant_id, sent.pieces, CASE
          WHEN stock.pieces IS DISTINCT FROM seen THEN 'changed'
          WHEN promised > sent.pieces THEN 'promised'
        END AS refused
        FROM jsonb_to_recordset(CAST(${sent} AS jsonb)) AS sent ("variantId" uuid, seen int, pieces int)
        LEFT JOIN stock ON variant_id = "variantId" AND place_id = (SELECT id FROM stock_place)
      ), changed AS (
        UPDATE stock SET pieces = judged.pieces FROM judged
        WHERE stock.variant_id = judged.variant_id AND place_id = (SELECT id FROM stock_place) AND refused IS NULL
        RETURNING stock.variant_id, place_id, old.pieces AS before, new.pieces AS after
      ), line AS (
        INSERT INTO stock_history (variant_id, place_id, change, pieces_after, reason)
        SELECT variant_id, place_id, after - before, after, ${param(reason, { codecId: 'pg/text@1' })}
        FROM changed WHERE after <> before ORDER BY variant_id
      )
      SELECT variant_id AS "variantId", refused AS code FROM judged WHERE refused IS NOT NULL`
    const refused = await tx.query(statement.returnsRow({ variantId: 'pg/uuid@1', code: 'pg/text@1' }).build())
    return refused as NotSet[]
  }

  /**
   * Takes the stock lines of these variants, in the order of their ids, as every change does: so two of them wait in line,
   * never for each other. The next statement sees what whoever held them before has written. What the rows of promises say
   * counts only after it, because whoever changes one of them holds its stock line.
   */
  async hold(variantIds: string[], tx: Transaction): Promise<void> {
    const { sql } = tx.raw
    const lines = sql`
      SELECT id FROM stock
      WHERE variant_id IN (${uuids(sql, variantIds)}) AND place_id = (SELECT id FROM stock_place)
      ORDER BY variant_id FOR UPDATE`
    await tx.execute(lines.affectedCount().build())
  }

  // ---- Promised pieces: docs/architecture/order-and-stock.md, part 7 ----

  /**
   * How many pieces of each of these variants are free for this holder: those that are free for everybody, and its own. One
   * statement, so both numbers are of the same moment.
   */
  async freeFor(holder: string | null, variantIds: string[]): Promise<{ variantId: string; free: number }[]> {
    const { client } = this.database
    const { sql } = client.raw
    const lines = sql`
      SELECT stock.variant_id AS "variantId", stock.pieces - promised + coalesce(own.pieces, 0) AS free FROM stock
      LEFT JOIN promised_pieces AS own
        ON own.variant_id = stock.variant_id AND own.place_id = stock.place_id
        AND own.holder = ${param(holder, { codecId: 'pg/uuid@1' })}
      WHERE stock.variant_id IN (${uuids(sql, variantIds)})`.returnsRow({ variantId: 'pg/uuid@1', free: 'pg/int4@1' })
    return await client.query(lines.build())
  }

  /** The variants of which this holder has pieces. */
  async heldBy(holder: string, tx: Transaction): Promise<string[]> {
    const rows = await tx.orm.public.PromisedPieces.where({ holder }).select('variantId').all()
    return rows.map(({ variantId }) => variantId)
  }

  /**
   * Makes the promise of this holder exactly so big, whatever it was before. False: so many are not free for this holder, and
   * nothing was changed. The stock line is held.
   */
  async promise(holder: string, variantId: string, pieces: number, until: Date | null, tx: Transaction) {
    const [who, what, many] = [uuid(holder), uuid(variantId), int(pieces)]
    const statement = tx.raw.sql`
      WITH own AS (
        SELECT coalesce(sum(pieces), 0)::int AS had FROM promised_pieces WHERE holder = ${who} AND variant_id = ${what}
      ), promise AS (
        UPDATE stock SET promised = promised - had + ${many} FROM own
        WHERE variant_id = ${what} AND place_id = (SELECT id FROM stock_place)
          AND stock.pieces - promised + had >= ${many}
        RETURNING variant_id, place_id
      )
      INSERT INTO promised_pieces (holder, variant_id, place_id, pieces, until)
      SELECT ${who}, variant_id, place_id, ${many}, ${time(until)} FROM promise
      ON CONFLICT (shop_id, holder, variant_id, place_id) DO UPDATE SET pieces = excluded.pieces, until = excluded.until
      RETURNING variant_id AS id`.returnsRow({ id: 'pg/uuid@1' })
    return (await tx.query(statement.build())).length === 1
  }

  /** What one holder has belongs to another one from now on. The stock lines are held. */
  async passOn(from: string, to: string, tx: Transaction): Promise<void> {
    await tx.orm.public.PromisedPieces.where({ holder: from }).updateAndCount({ holder: to })
  }

  /** Gives up what this holder has, but for these variants. The stock lines are held. */
  async giveUp(holder: string, butFor: string[], tx: Transaction): Promise<void> {
    const { sql } = tx.raw
    await this.takeAway(sql`holder = ${uuid(holder)} AND variant_id NOT IN (${uuids(sql, butFor)})`, tx)
  }

  /** The first variants behind this one, by their ids, with a promise whose end is over at `moment`. At most so many. */
  async ranOut(moment: Date, behind: string, most: number): Promise<string[]> {
    const { client } = this.database
    const over = client.raw.sql`
      SELECT DISTINCT variant_id AS id FROM promised_pieces
      WHERE until <= ${time(moment)} AND variant_id > ${uuid(behind)} ORDER BY id LIMIT ${int(most)}`
    return (await client.query(over.returnsRow({ id: 'pg/uuid@1' }).build())).map(({ id }) => id)
  }

  /** Gives up what of these variants is still over. The stock lines are held. */
  async giveUpWhatRanOut(variantIds: string[], moment: Date, tx: Transaction): Promise<void> {
    const { sql } = tx.raw
    await this.takeAway(sql`until <= ${time(moment)} AND variant_id IN (${uuids(sql, variantIds)})`, tx)
  }

  /** Takes these rows of promises away, and lowers each number by what they held, in one statement. */
  private async takeAway(rows: ReturnType<Transaction['raw']['sql']>, tx: Transaction): Promise<void> {
    const statement = tx.raw.sql`
      WITH gone AS (
        DELETE FROM promised_pieces WHERE ${rows.returns('pg/bool@1')} RETURNING variant_id, place_id, pieces
      ), free AS (
        SELECT variant_id, place_id, sum(pieces)::int AS pieces FROM gone GROUP BY variant_id, place_id
      )
      UPDATE stock SET promised = promised - free.pieces FROM free
      WHERE stock.variant_id = free.variant_id AND stock.place_id = free.place_id`
    await tx.execute(statement.affectedCount().build())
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
