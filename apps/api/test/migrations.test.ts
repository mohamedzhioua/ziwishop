import { randomBytes } from 'node:crypto'
import { Pool } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './support/prisma.js'
import { addressOf, onServer } from './support/server.js'

// Every other database of the tests is empty when the migrations run. This one has products by then.
describe('a migration that fills in values', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const pool = new Pool({ connectionString: addressOf(name) })
  const migrate = (...to: string[]) => prisma('db', 'migrate', '--db', addressOf(name), ...to)

  beforeAll(() => onServer(`CREATE DATABASE ${name}`), 60_000)
  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 60_000)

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
