import { randomBytes } from 'node:crypto'
import type { TestProject } from 'vitest/node'
import { prisma } from './prisma.js'
import { addressOf, onServer } from './server.js'

declare module 'vitest' {
  interface ProvidedContext {
    builtDatabase: string
  }
}

/**
 * Once per run, before the first test file: one database, built by the migrations of this repository and by nothing else.
 * `useDatabase()` gives each test file a copy of it. Prisma's tool takes seconds and much memory, a copy takes neither.
 */
export default async function build(project: TestProject) {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}_built`
  const drop = () => onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  await onServer(`CREATE DATABASE ${name}`)
  try {
    await prisma('db', 'migrate', '--db', addressOf(name))
  } catch (error) {
    await drop()
    throw error
  }
  project.provide('builtDatabase', name)
  return drop
}
