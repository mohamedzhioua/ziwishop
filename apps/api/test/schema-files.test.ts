import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './support/database.js'

// The only test here that asks no route and no table: Prisma writes these files, and they are committed.
describe('what Prisma writes', { timeout: 60_000 }, () => {
  let folder: string
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'ziwi-schema-'))
  })
  afterAll(() => rm(folder, { recursive: true }))

  it('is what the schema file gives today', async () => {
    await prisma('contract', 'emit', '--output-path', folder)

    for (const name of ['contract.json', 'contract.d.ts']) {
      const committed = await readFile(new URL(`../src/database/${name}`, import.meta.url), 'utf8')
      expect(committed === (await readFile(join(folder, name), 'utf8')), `${name} is old: run "schema:write"`).toBe(
        true,
      )
    }
  })

  it('is complete and unchanged in every migration', async () => {
    await expect(prisma('migration', 'check')).resolves.toBeDefined()
  })
})
