import { randomBytes } from 'node:crypto'
import { Pool } from 'pg'
import { afterAll, beforeAll, inject } from 'vitest'
import { giveRule } from './purchase.js'
import { addressOf, onServer } from './server.js'

/**
 * A database for one test file: a copy of the one that the migrations built (`built-database.ts`), gone after the file.
 * Tunisia has its rule for a delivery and a return, so that one can buy there. Call it inside a `describe` with the tag
 * `database`.
 */
export function useDatabase() {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const url = addressOf(name)
  const pool = new Pool({ connectionString: url })

  beforeAll(async () => {
    await onServer(`CREATE DATABASE ${name} TEMPLATE ${inject('builtDatabase')}`)
    await giveRule(pool)
  }, 60_000)

  // PostgreSQL writes everything to the disk before it drops a database. On a busy machine that takes its time.
  afterAll(async () => {
    // The pool does not wait for a connection that a test threw away. The drop ends it, and nobody needs to hear of that.
    pool.on('error', () => undefined)
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 60_000)

  return { url, pool }
}
