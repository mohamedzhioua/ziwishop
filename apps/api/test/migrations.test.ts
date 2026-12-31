import { randomBytes } from 'node:crypto'
import { Pool } from 'pg'
import { getConstructionPlans } from 'pg-boss'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate as migrateAll } from './support/migrate.js'
import { prisma } from './support/prisma.js'
import { addressOf, onServer } from './support/server.js'

// Every other database of the tests is empty when the migrations run. This one has products by then.
describe('a migration that fills in values', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  const migrate = (...to: string[]) => prisma('db', 'migrate', '--db', addressOf(name), ...to)

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 180_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 180_000)

  // Prisma's tool runs twice. That takes some seconds, and on a busy computer a minute.
  it(
    'shows the products that the shop showed before there was "Show", and hides the others',
    { timeout: 180_000 },
    async () => {
      await migrate('--to', '20261227T1652_add_size_version')
      const add = async (address: string | null) => {
        const { rows } = await pool.query<{ id: string }>('INSERT INTO product DEFAULT VALUES RETURNING id')
        await pool.query('INSERT INTO colour (product_id, address) VALUES ($1, $2)', [rows[0]!.id, address])
        return rows[0]!.id
      }
      const inShop = await add('cape-navy')
      const notYet = await add(null)
      await migrate()

      const { rows } = await pool.query('SELECT id, is_shown, first_shown_at FROM product ORDER BY id')
      expect(rows).toEqual([
        { id: inShop, is_shown: true, first_shown_at: new Date('2026-12-27T00:00:00Z') },
        { id: notYet, is_shown: false, first_shown_at: null },
      ])
    },
  )
})

// Two tools change this database. Each must leave alone what it does not know (docs/adr/0035).
describe('database:migrate', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  /** Every column of the tables of one schema, and every index: what a migration could change. */
  const shapeOf = async (schema: string) => {
    const columns = `SELECT table_name, column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_schema = $1 ORDER BY 1, 2`
    const indexes = 'SELECT indexdef FROM pg_indexes WHERE schemaname = $1 ORDER BY 1'
    const [ofTables, ofIndexes] = await Promise.all([columns, indexes].map((ask) => pool.query<object>(ask, [schema])))
    return [...ofTables!.rows, ...ofIndexes!.rows]
  }

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 180_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 180_000)

  it(
    'brings our tables and those of the list of work, and neither tool touches those of the other',
    { timeout: 240_000 },
    async () => {
      // As on a server that has an older version: ours are not at their end, and the list of work is there already.
      await prisma('db', 'migrate', '--db', addressOf(name), '--to', '20261230T1857_add_country_rules')
      await pool.query(getConstructionPlans())
      await pool.query('SELECT pgboss.create_queue(\'kept\', \'{"policy": "standard"}\')')
      const [before, theirs] = [await shapeOf('public'), await shapeOf('pgboss')]

      await migrateAll(addressOf(name))
      const ours = await shapeOf('public')
      expect(ours.length).toBeGreaterThan(before.length)
      expect(await shapeOf('pgboss')).toEqual(theirs)
      expect((await pool.query("SELECT name FROM pgboss.queue WHERE name = 'kept'")).rowCount).toBe(1)

      // Where its tables are missing, it brings them. A second time it changes nothing.
      await pool.query('DROP SCHEMA pgboss CASCADE')
      for (let times = 0; times < 2; times += 1) {
        await migrateAll(addressOf(name))
        expect(await shapeOf('public')).toEqual(ours)
        expect(await shapeOf('pgboss')).toEqual(theirs)
      }
    },
  )
})
