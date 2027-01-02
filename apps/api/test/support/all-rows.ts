import type { Pool } from 'pg'

/** Every row of every table, as a text, under the id of its shop. A job of the list of work is one too. */
export type Rows = Map<string, { table: string; row: Record<string, unknown> }[]>

const TABLES = `SELECT relname AS name FROM pg_class
  WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p') AND relname <> 'shop' ORDER BY relname`
const JOBS = `SELECT 'job' AS "table", data->>'shop' AS shop, jsonb_build_object('id', id, 'data', data) AS row
  FROM pgboss.job WHERE data ? 'shop'`

/** The columns that a row is put back with: PostgreSQL makes the others of them itself. */
const COLUMNS = `SELECT string_agg(quote_ident(attname), ', ') AS columns FROM pg_attribute
  WHERE attrelid = $1::regclass AND attnum > 0 AND NOT attisdropped AND attgenerated = ''`

/** As the owner, who sees all shops. A table that comes later is in it by itself. */
export async function allRows(pool: Pool): Promise<Rows> {
  const { rows: tables } = await pool.query<{ name: string }>(TABLES)
  const each = tables.map(
    ({ name }) => `SELECT '${name}' AS "table", shop_id::text AS shop, to_jsonb(t) AS row FROM "${name}" AS t`,
  )
  const { rows } = await pool.query<{ table: string; shop: string; row: Record<string, unknown> }>(
    `SELECT * FROM (${[...each, JOBS].join(' UNION ALL ')}) AS every ORDER BY shop, "table", row::text`,
  )
  const all: Rows = new Map()
  for (const { shop, ...row } of rows) all.set(shop, [...(all.get(shop) ?? []), row])
  return all
}

/** Puts the rows of every shop back as they were. The rules of PostgreSQL wait meanwhile: what comes back was right before. */
export async function putBack(pool: Pool, was: Rows): Promise<void> {
  const is = await allRows(pool)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SET LOCAL session_replication_role = replica')
    for (const shop of new Set([...was.keys(), ...is.keys()])) {
      const [before, now] = [was.get(shop) ?? [], is.get(shop) ?? []]
      for (const table of new Set([...before, ...now].map(({ table }) => table))) {
        const rowsOf = (rows: typeof before) =>
          JSON.stringify(rows.flatMap((one) => (one.table === table ? one.row : [])))
        if (rowsOf(before) === rowsOf(now)) continue
        if (table === 'job') {
          const ids = before.flatMap((one) => (one.table === 'job' ? [one.row.id] : []))
          await client.query(`DELETE FROM pgboss.job WHERE data->>'shop' = $1 AND NOT id = ANY($2::uuid[])`, [
            shop,
            ids,
          ])
          continue
        }
        await client.query(`DELETE FROM "${table}" WHERE shop_id = $1`, [shop])
        const { columns } = (await client.query<{ columns: string }>(COLUMNS, [`"${table}"`])).rows[0]!
        await client.query(
          `INSERT INTO "${table}" (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::"${table}", $1)`,
          [rowsOf(before)],
        )
      }
    }
    await client.query('COMMIT')
  } finally {
    client.release(true)
  }
}

/** Every value that stands somewhere in it, however deep. */
export function valuesIn(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(valuesIn)
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(valuesIn) : [value]
}
