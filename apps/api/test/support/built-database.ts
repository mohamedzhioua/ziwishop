import { randomBytes } from 'node:crypto'
import type { TestProject } from 'vitest/node'
import { migrate } from './migrate.js'
import { addressOf, onServer } from './server.js'

declare module 'vitest' {
  interface ProvidedContext {
    builtDatabase: string
    /** The id of the shop ZIWI, which is the same in every copy. */
    ziwi: string
  }
}

/**
 * Once per run, before the first test file: one database, built by `database:migrate` and by nothing else: our
 * tables and those of the list of work.
 * `useDatabase()` gives each test file a copy of it. The two tools take seconds and much memory, a copy takes neither.
 */
export default async function build(project: TestProject) {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}_built`
  const drop = () => onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  await onServer(`CREATE DATABASE ${name}`)
  try {
    await migrate(addressOf(name))
  } catch (error) {
    await drop()
    throw error
  }
  project.provide('builtDatabase', name)
  const [ziwi] = await onServer(`SELECT id FROM shop WHERE address = 'ziwi'`, name)
  project.provide('ziwi', ziwi!.id as string)
  return drop
}
