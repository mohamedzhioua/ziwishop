import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Size {
  id: string
  version: number
  name: string
  texts: object[]
}
interface List {
  sizes: Size[]
}

// Why a save is refused stands in refusals.test.ts.
describe('the list of sizes', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const read = async () => (await app.inject('/api/admin/ziwi/sizes')).json<List>()
  const save = async (sizes: (Size | { name: string })[]) => {
    const answer = await app.inject({ method: 'PUT', url: '/api/admin/ziwi/sizes', payload: { sizes } })
    expect(answer.statusCode).toBe(200)
    return answer.json<List>()
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  beforeEach(() => pool.query('TRUNCATE size CASCADE'))
  afterAll(() => app.close())

  it('is empty before the first size', async () => {
    expect(await read()).toEqual({ sizes: [] })
  })

  it('keeps the order that was sent, and gives a new size its id', async () => {
    const first = await save([{ name: 'S' }, { name: ' M ' }, { name: 'L' }])
    const [small, medium, large] = first.sizes
    expect(first.sizes.map(({ name }) => name)).toEqual(['S', 'M', 'L'])

    const second = await save([{ name: 'XS' }, large!, small!, medium!])
    expect(second.sizes).toEqual([
      { id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string, version: 1, name: 'XS', texts: small!.texts },
      { ...large, version: 2 },
      { ...small, version: 2 },
      { ...medium, version: 2 },
    ])
    expect(await read()).toEqual(second)
  })

  it('lets two sizes change names with each other in one save', async () => {
    const [small, medium] = (await save([{ name: 'S' }, { name: 'M' }])).sizes
    const swapped = [
      { ...small!, name: 'M' },
      { ...medium!, name: 'S' },
    ]

    expect(await save(swapped)).toEqual({ sizes: swapped.map((size) => ({ ...size, version: 2 })) })
  })

  it('raises the version of a size whose name or place changes, and of no other', async () => {
    const [small, medium, large] = (await save([{ name: 'S' }, { name: 'M' }, { name: 'L' }])).sizes
    const renamed = await save([small!, { ...medium!, name: 'Medium' }, large!])
    expect(renamed.sizes).toEqual([small, { ...medium, version: 2, name: 'Medium' }, large])

    const moved = await save([small!, large!, renamed.sizes[1]!])
    expect(moved.sizes).toEqual([small, { ...large, version: 2 }, { ...medium, version: 3, name: 'Medium' }])
  })

  it('keeps every version when nothing changes, however often the same list comes', async () => {
    const first = await save([{ name: 'S' }, { name: 'M' }])

    expect(await save(first.sizes)).toEqual(first)
    expect(await save(first.sizes)).toEqual(first)
  })
})
