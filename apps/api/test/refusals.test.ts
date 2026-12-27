import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { checkWithZod } from '../src/check-values.js'
import { Database } from '../src/database/database.js'
import { startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Size {
  id?: string
  version?: number
  name: string
}

it('names a wrong value in a body by its JSON Pointer', async () => {
  const priced = z.object({ price: z.int({ error: 'not-a-whole-number' }) })
  const schema = z.object({ variants: z.array(priced), 'S/M ~ L': priced })
  const body = {
    variants: [{ price: 5900 }, { price: 5900 }, { price: 5900 }, { price: 59.5 }],
    'S/M ~ L': { price: '59' },
  }

  await expect(checkWithZod.transform(body, { type: 'body', schema })).rejects.toMatchObject({
    fields: [
      { field: '/variants/3/price', code: 'not-a-whole-number' },
      { field: '/S~1M ~0 L/price', code: 'not-a-whole-number' },
    ],
  })
})

// The list of sizes is the first thing that is saved, and what is shown with it holds for every save. One thing holds only
// at the strictest level, which the list asks for: what was read must still be so at the end.
describe('a save', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  /** S, M and L, with their ids. */
  let stored: Size[]

  const save = (sizes: unknown) => app.inject({ method: 'PUT', url: '/api/admin/sizes', payload: { sizes } })
  const kept = async () => (await app.inject('/api/admin/sizes')).json<{ sizes: Size[] }>().sizes

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  beforeEach(async () => {
    await pool.query('TRUNCATE size CASCADE')
    await save([{ name: 'S' }, { name: 'M' }, { name: 'L' }])
    stored = await kept()
  })
  afterAll(() => app.close())

  it('is refused at the field of each name that is taken, not only the first', async () => {
    const answer = await save([...stored, { name: 'M' }, { name: 'XL' }, { name: 'S' }])

    expect(answer.statusCode).toBe(409)
    expect(answer.headers['content-type']).toMatch(/^application\/problem\+json/)
    expect(answer.json()).toEqual({
      type: '/problems/refused',
      title: 'Conflict',
      status: 409,
      detail: '/sizes/3/name: taken, /sizes/5/name: taken',
      fields: [
        { field: '/sizes/3/name', code: 'taken' },
        { field: '/sizes/5/name', code: 'taken' },
      ],
    })
    expect(await kept()).toEqual(stored)
  })

  it('is refused at the field of a name that another one has in other capitals', async () => {
    const answer = await save([...stored, { name: 'm' }, { name: 'XL' }, { name: 'xl' }])

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({
      fields: [
        { field: '/sizes/3/name', code: 'taken' },
        { field: '/sizes/5/name', code: 'taken' },
      ],
    })
    expect(await kept()).toEqual(stored)
  })

  // Ours changes only the size in the middle, which the other save left as it was. So only a version tells them apart.
  it.each<[string, (sizes: Size[]) => Size[]]>([
    ['renamed a size', ([small, ...others]) => [{ ...small!, name: 'Small' }, ...others]],
    ['changed their order', (sizes) => sizes.toReversed()],
  ])('is refused when somebody else %s meanwhile, and what that one wrote stays', async (_, change) => {
    const other = await save(change(stored))
    expect(other.statusCode).toBe(200)
    const answer = await save(stored.with(1, { ...stored[1]!, name: 'Medium' }))

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [{ field: '/sizes', code: 'changed' }] })
    expect({ sizes: await kept() }).toEqual(other.json())
  })

  it('is refused when the same one comes a second time, because the first one has changed something', async () => {
    const sent = stored.with(1, { ...stored[1]!, name: 'Medium' })
    const first = await save(sent)
    const second = await save(sent)

    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(409)
    expect(second.json()).toMatchObject({ fields: [{ field: '/sizes', code: 'changed' }] })
    expect({ sizes: await kept() }).toEqual(first.json())
  })

  it('names the version that is missing of a part with an id', async () => {
    const answer = await save(stored.with(1, { id: stored[1]!.id!, name: 'Medium' }))

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({
      type: '/problems/wrong-value',
      fields: [{ field: '/sizes/1/version', code: 'missing' }],
    })
    expect(await kept()).toEqual(stored)
  })

  it('is refused when a part of the whole is missing in it, and that part stays', async () => {
    const answer = await save(stored.slice(1))

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [{ field: '/sizes', code: 'changed' }] })
    expect(await kept()).toEqual(stored)
  })

  it.each([
    ['is not there', {}, 'missing'],
    ['has only spaces', { name: '  ' }, 'missing'],
    ['is a number', { name: 38 }, 'not-valid'],
    ['has a zero byte', { name: 'X\0L' }, 'not-valid'],
    ['has no letter and no digit, only a sign that nobody sees', { name: '\u200b' }, 'not-valid'],
    ['is too long', { name: 'Extra extra extra large' }, 'too-long'],
  ])('names a text that %s', async (_, size, code) => {
    const answer = await save([...stored, size])

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ type: '/problems/wrong-value', fields: [{ field: '/sizes/3/name', code }] })
    expect(await kept()).toEqual(stored)
  })

  describe('that meets another one at the same moment', () => {
    /** The other save has written its rows, and ends only when each of ours waits for it. So they meet each time. */
    async function savesDuring(statement: string, lists: Size[][]) {
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(statement)
        const answers = lists.map((sizes) => save(sizes))
        const waiting = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
        await expect.poll(async () => (await pool.query(waiting)).rowCount, { timeout: 10_000 }).toBe(lists.length)
        await other.query('COMMIT')
        return await Promise.all(answers)
      } finally {
        other.release(true)
      }
    }
    const saveDuring = async (statement: string, sizes: Size[]) => (await savesDuring(statement, [sizes]))[0]!

    it('is refused at the field of the name that the other one took', async () => {
      const answer = await saveDuring(`INSERT INTO size (name, place) VALUES ('XL', 4)`, [...stored, { name: 'XL' }])

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [
          { field: '/sizes/3/name', code: 'taken' },
          { field: '/sizes', code: 'changed' },
        ],
      })
      expect((await kept()).map(({ name }) => name)).toEqual(['S', 'M', 'L', 'XL'])
    })

    it('is refused when the other one renamed another part, so one of the two is kept', async () => {
      const lists = [0, 2].map((at) => stored.with(at, { ...stored[at]!, name: `Size ${at}` }))
      // Each has read the list before the other one writes. The rows that they write are not the same.
      const answers = await savesDuring('SELECT id FROM size FOR UPDATE', lists)

      expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409])
      const [first, second] = answers.toSorted((a, b) => a.statusCode - b.statusCode)
      expect(second!.json()).toMatchObject({ fields: [{ field: '/sizes', code: 'changed' }] })
      expect({ sizes: await kept() }).toEqual(first!.json())
    })

    it('is refused when the other one added a part', async () => {
      const added = `WITH moved AS (UPDATE size SET place = place + 1) INSERT INTO size (name, place) VALUES ('XS', 1)`
      const answer = await saveDuring(added, stored.toReversed())

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({ fields: [{ field: '/sizes', code: 'changed' }] })
      expect((await kept()).map(({ name }) => name)).toEqual(['XS', 'S', 'M', 'L'])
    })

    it('is done again from its beginning, also when PostgreSQL says no only at its end', async () => {
      const other = `BEGIN ISOLATION LEVEL SERIALIZABLE; SELECT name FROM size;
        INSERT INTO size (name, place) VALUES ('XS', 0); COMMIT`
      const seen: number[] = []
      await app.get(Database).save(
        '/sizes',
        async (tx) => {
          seen.push((await tx.orm.public.Size.select('id').all()).length)
          await tx.orm.public.Size.create({ name: 'XL', place: 4 })
          if (seen.length === 1) await pool.query(other)
        },
        'Serializable',
      )

      expect(seen).toEqual([3, 4])
      expect((await kept()).map(({ name }) => name)).toEqual(['XS', 'S', 'M', 'L', 'XL'])
    })

    it('is kept at its first try at the usual level, although the other one changed what it had read', async () => {
      const other = `BEGIN ISOLATION LEVEL SERIALIZABLE; SELECT name FROM size;
        INSERT INTO size (name, place) VALUES ('XS', 0); COMMIT`
      let times = 0
      await app.get(Database).save('/version', async (tx) => {
        times += 1
        await tx.orm.public.Size.select('id').all()
        await tx.orm.public.Size.create({ name: 'XL', place: 4 })
        if (times === 1) await pool.query(other)
      })

      expect(times).toBe(1)
    })

    it('is given up after the third time: the whole thing has changed', async () => {
      let times = 0
      const collides = app.get(Database).save('/sizes', async (tx) => {
        times += 1
        await tx.orm.public.Size.create({ name: 'S', place: 4 })
      })

      await expect(collides).rejects.toMatchObject({ fields: [{ field: '/sizes', code: 'changed' }] })
      expect(times).toBe(3)
    })
  })
})
