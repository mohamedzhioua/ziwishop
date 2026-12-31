import { randomBytes } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import { Pool } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './support/prisma.js'
import { addressOf, onServer } from './support/server.js'

// The other tests begin with a database that has all migrations. This one needs the variants from before the stock.
describe('the migration that brings the stock', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  /** Brings the database to this migration. With `^` at its end: to the one before. Without a name: to the newest. */
  const migrate = (to?: string) => prisma('db', 'migrate', '--db', addressOf(name), ...(to ? ['--to', to] : []))
  /** Every row of the tables that were there before the stock. */
  async function rowsFromBefore() {
    const tables = ['product', 'product_text', 'colour', 'size', 'variant', 'price', 'picture', 'category']
    const rows: Record<string, object[]> = {}
    for (const table of [...tables, 'product_in_category']) {
      const key = { price: 'variant_id', product_text: 'product_id', product_in_category: 'product_id' }[table] ?? 'id'
      rows[table] = (await pool.query<object>(`SELECT * FROM ${table} ORDER BY ${key}`)).rows
    }
    return rows
  }

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 180_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 180_000)

  // Prisma's tool runs three times. That takes some seconds, and on a busy computer more than a minute.
  it(
    'gives each variant that exists its line, with 0 pieces, at the one place, and the ones after it lose nothing',
    { timeout: 270_000 },
    async () => {
      const folders = await readdir(new URL('../migrations/app/', import.meta.url))
      const brings = folders.find((folder) => folder.endsWith('_add_stock'))!
      await migrate(`${brings}^`)
      await pool.query(
        `WITH product AS (INSERT INTO product DEFAULT VALUES RETURNING id),
         colour AS (INSERT INTO colour (product_id) SELECT id FROM product RETURNING id),
         sizes AS (INSERT INTO size (name, place) VALUES ('S', 1), ('M', 2), ('L', 3) RETURNING id, name),
         variant AS (INSERT INTO variant (colour_id, size_id, code)
           SELECT colour.id, sizes.id, sizes.name FROM colour, sizes RETURNING id),
         price AS (INSERT INTO price (variant_id, amount, currency, holds_from)
           SELECT id, 5900, 'EUR', '2026-12-27' FROM variant),
         text AS (INSERT INTO product_text (product_id, language, name) SELECT id, 'en', 'Coat' FROM product),
         picture AS (INSERT INTO picture (colour_id, place, width, height) SELECT id, 1, 900, 1200 FROM colour),
         category AS (INSERT INTO category (address, place) VALUES ('women', 1) RETURNING id)
       INSERT INTO product_in_category (product_id, category_id) SELECT product.id, category.id FROM product, category`,
      )
      const before = await rowsFromBefore()
      expect(Object.values(before).map((rows) => rows.length)).toEqual([1, 1, 1, 3, 3, 3, 1, 1, 1])
      await migrate(brings)

      const hasItsLines = async () => {
        const { rows } = await pool.query<object>(
          `SELECT variant.code, stock.pieces, stock.low_level, stock_place.id IS NOT NULL AS at_a_place
         FROM variant LEFT JOIN stock ON stock.variant_id = variant.id LEFT JOIN stock_place ON stock_place.id = place_id
         ORDER BY variant.code`,
        )
        expect(rows).toEqual(['L', 'M', 'S'].map((code) => ({ code, pieces: 0, low_level: 2, at_a_place: true })))
        const { rows: counts } = await pool.query<object>(
          'SELECT (SELECT count(*)::int FROM stock_place) AS places, (SELECT count(*)::int FROM stock_history) AS lines',
        )
        expect(counts).toEqual([{ places: 1, lines: 0 }])
      }
      await hasItsLines()

      // The ones after it may add columns. Every row and every value from before is still there.
      await migrate()
      expect(await rowsFromBefore()).toMatchObject(before)
      await hasItsLines()
    },
  )
})
