import { randomBytes } from 'node:crypto'
import { Pool } from 'pg'
import { afterAll, aroundAll, beforeAll, inject } from 'vitest'
import { inShop, type Shop } from '../../src/database/shop-pool.js'
import { giveRule } from './purchase.js'
import { addressOf, appAddressOf, onServer, ownerWorksForZiwi } from './server.js'

/** The shop that the migrations make. */
export const ziwi = (): Shop => ({ address: 'ziwi', id: inject('ziwi') })

/**
 * A database for one test file: a copy of the one that the migrations built (`built-database.ts`), gone after the file.
 * Tunisia has its rule for a delivery and a return, so that one can buy there. Call it inside a `describe` with the tag
 * `database`.
 *
 * `url` is for the API, whose user sees one shop. `pool` is that of the owner, who sees all, and writes for ZIWI where a
 * statement names no shop. The tests themselves run in ZIWI: many call a service by hand, and not through a request. With
 * `isInShop: false` they run in none. `ownUrl` is for a list of work with a clock of the test: pg-boss then changes a function of
 * its own, which only its owner may do.
 */
export function useDatabase({ isInShop = true } = {}) {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const url = appAddressOf(name)
  const ownUrl = addressOf(name)
  const pool = new Pool({ connectionString: ownUrl })

  if (isInShop) aroundAll((run) => inShop(ziwi(), run))

  beforeAll(async () => {
    await onServer(`CREATE DATABASE ${name} TEMPLATE ${inject('builtDatabase')}`)
    await ownerWorksForZiwi(name)
    await giveRule(pool)
    // pg-boss keeps the time of a clock of the test in a table that it makes then. The API reads it when it adds a job.
    await pool.query('ALTER DEFAULT PRIVILEGES IN SCHEMA pgboss GRANT SELECT ON TABLES TO ziwi_app')
  }, 60_000)

  // PostgreSQL writes everything to the disk before it drops a database. On a busy machine that takes its time.
  afterAll(async () => {
    // The pool does not wait for a connection that a test threw away. The drop ends it, and nobody needs to hear of that.
    pool.on('error', () => undefined)
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 60_000)

  return { url, ownUrl, pool }
}
