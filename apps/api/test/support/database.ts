import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { Pool } from 'pg'
import { afterAll, beforeAll } from 'vitest'
import { addressOf, onServer } from './server.js'

const script = fileURLToPath(new URL('../../scripts/prisma.mjs', import.meta.url))

/** Runs Prisma's command-line tool. Rejects, with all it printed, when the tool fails. */
export const prisma = (...args: string[]) => promisify(execFile)(process.execPath, [script, ...args])

/**
 * A database for one test file, built by the migrations of this repository and by nothing else, and gone after it.
 * Call it inside a `describe` with the tag `database`.
 */
export function useDatabase() {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  const url = addressOf(name)
  const pool = new Pool({ connectionString: url })

  beforeAll(async () => {
    await onServer(`CREATE DATABASE ${name}`)
    await prisma('db', 'migrate', '--db', url)
  }, 60_000)

  afterAll(async () => {
    await pool.end()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  })

  return { url, pool }
}
