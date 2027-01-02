import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits, withoutHurry } from './support/meeting.js'
import { expectSums, inMinutes, letItRunOut, notEnough, promisesIn, rowsOf } from './support/promises.js'

type Numbers = [pieces: number, promised: number]
interface Import {
  wrong: { field: string; code: string }[]
  seen: string
}

const WAITING = `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`

// That a promised piece is not free, and that 50 at once get no piece twice, is the test D5-R2-promised-pieces.
describe('promised pieces', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let promises: ReturnType<typeof promisesIn>
  let coats = 0

  /** A new coat with so many pieces of S, M and L. Gives back the ids of the three, and their codes. */
  async function coat(...pieces: [number, number, number]) {
    coats += 1
    const prices = inEachCurrency(5900)
    const codes = ['S', 'M', 'L'].map((size) => `COAT-${coats}-${size}`)
    const variants = ['S', 'M', 'L'].map((size, at) => ({ size, code: codes[at]!, prices }))
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }))
    const known = await pool.query<{ id: string; code: string }>('SELECT id, code FROM variant WHERE code = ANY($1)', [
      codes,
    ])
    const ids = codes.map((code) => known.rows.find((row) => row.code === code)!.id) as [string, string, string]
    for (const [at, id] of ids.entries())
      if (pieces[at]! > 0) await promises.stock.addOrTake('received', [line(id, pieces[at]!)])
    return { ids, codes }
  }
  const line = (variantId: string, pieces: number) => ({ variantId, pieces })
  const numbers = async (ids: string[]) =>
    (await promises.stock.linesOf(ids)).map(({ pieces, promised }): Numbers => [pieces, promised])
  const change = (reason: string, ...lines: object[]) =>
    app.inject({ method: 'POST', url: '/api/admin/ziwi/stock/changes', payload: { reason, lines } })
  const inFile = (path: string, code: string, pieces: number, now: number) =>
    app.inject({
      method: 'POST',
      url: `/api/admin/ziwi/products/${path}`,
      headers: { 'content-type': 'text/csv' },
      payload: `code,pieces,pieces_new\r\n${code},${pieces},${now}\r\n`,
    })

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    promises = promisesIn(app)
  })
  afterEach(() => expectSums(pool))
  afterAll(() => app.close())

  describe('for a checkout', () => {
    it('begin for every piece or for none, and each size that is short is named', async () => {
      const { ids } = await coat(5, 1, 0)
      const [small, medium, large] = ids
      const bag = randomUUID()
      const opened = promises.open(bag, [line(large, 1), line(small, 2), line(medium, 2)])

      await expect(opened).rejects.toMatchObject({
        fields: expect.arrayContaining(notEnough(medium, large).fields) as [],
      })
      expect(await rowsOf(pool, bag)).toEqual([])
      expect(await numbers(ids)).toEqual([
        [5, 0],
        [1, 0],
        [0, 0],
      ])
    })

    it('are no more after twenty times, and as many as asked for when the number changes', async () => {
      const { ids } = await coat(5, 5, 0)
      const [small, medium] = ids
      const [bag, other] = [randomUUID(), randomUUID()]
      await promises.open(other, [line(small, 2)])
      for (let times = 0; times < 20; times += 1) await promises.open(bag, [line(small, 3), line(medium, 1)])
      expect(await numbers(ids)).toEqual([
        [5, 5],
        [5, 1],
        [0, 0],
      ])

      // Its own three are free for it, and a fourth is not.
      await expect(promises.open(bag, [line(small, 4)])).rejects.toEqual(notEnough(small))
      await promises.open(bag, [line(small, 1)])
      expect(await numbers(ids)).toEqual([
        [5, 3],
        [5, 0],
        [0, 0],
      ])
      expect(await rowsOf(pool, bag)).toEqual([{ ...line(small, 1), ends: true }])
      expect(await rowsOf(pool, other)).toEqual([{ ...line(small, 2), ends: true }])
    })

    it('end when the caller says', async () => {
      const [small] = (await coat(5, 0, 0)).ids
      const bag = randomUUID()
      const end = inMinutes(7)
      await promises.open(bag, [line(small, 1)], end)

      const { rows } = await pool.query<{ until: Date }>('SELECT until FROM promised_pieces WHERE holder = $1', [bag])
      expect(rows).toEqual([{ until: end }])
    })

    it('are over at the moment that the caller of the job gives, and by no other clock', async () => {
      const [small] = (await coat(5, 0, 0)).ids
      await promises.open(randomUUID(), [line(small, 1)], inMinutes(15))
      await promises.stock.freeWhatRanOut(inMinutes(14))
      expect(await numbers([small])).toEqual([[5, 1]])
      await promises.stock.freeWhatRanOut(inMinutes(16))
      expect(await numbers([small])).toEqual([[5, 0]])
    })

    it('are free again when it is given up, and those of nobody else', async () => {
      const { ids } = await coat(5, 5, 0)
      const [small, medium] = ids
      const [bag, other] = [randomUUID(), randomUUID()]
      await promises.open(bag, [line(small, 2), line(medium, 2)])
      await promises.open(other, [line(small, 1)])
      // The second time there is nothing left to give up.
      await promises.leave(bag)
      await promises.leave(bag)

      expect(await numbers(ids)).toEqual([
        [5, 1],
        [5, 0],
        [0, 0],
      ])
      expect(await rowsOf(pool, other)).toHaveLength(1)
    })

    it('are the same when it is opened twice at the same moment', async () => {
      const [small] = (await coat(5, 0, 0)).ids
      const bag = randomUUID()
      const open = () => promises.open(bag, [line(small, 2)])
      await savesDuring(pool, `SELECT id FROM stock WHERE variant_id = '${small}' FOR UPDATE`, [open, open])

      expect(await numbers([small])).toEqual([[5, 2]])
    })
  })

  describe('for an order', () => {
    it('are those of its bag, and what is missing there is promised now', async () => {
      const { ids } = await coat(2, 2, 2)
      const [small, medium, large] = ids
      const [bag, order] = [randomUUID(), randomUUID()]
      await promises.open(bag, [line(small, 2), line(large, 1)])
      await promises.buy(bag, order, [line(small, 2), line(medium, 1)])

      expect(await rowsOf(pool, bag)).toEqual([])
      expect(await rowsOf(pool, order)).toEqual([
        { ...line(medium, 1), ends: false },
        { ...line(small, 2), ends: false },
      ])
      expect(await numbers(ids)).toEqual([
        [2, 2],
        [2, 1],
        [2, 0],
      ])
    })

    it('are refused when somebody else has them by now, and then its bag keeps what it had', async () => {
      const { ids } = await coat(1, 1, 0)
      const [small, medium] = ids
      const [bag, faster, order] = [randomUUID(), randomUUID(), randomUUID()]
      await promises.open(bag, [line(medium, 1)])
      await promises.open(faster, [line(small, 1)])

      const bought = promises.buy(bag, order, [line(small, 1), line(medium, 1)])
      await expect(bought).rejects.toEqual(notEnough(small))
      expect(await rowsOf(pool, order)).toEqual([])
      expect(await rowsOf(pool, bag)).toEqual([{ ...line(medium, 1), ends: true }])
    })

    it('stay when the job looks while the order takes them over', async () => {
      const [small] = (await coat(5, 0, 0)).ids
      const [bag, left, order] = [randomUUID(), randomUUID(), randomUUID()]
      await promises.open(bag, [line(small, 2)])
      await promises.open(left, [line(small, 1)])
      for (const holder of [bag, left]) await letItRunOut(pool, holder)

      await withoutHurry(async () => {
        let job: Promise<void> | undefined
        await promises.buy(bag, order, [line(small, 2)], async () => {
          // It sees the row of the bag, whose end is over, and waits for the stock line.
          job = promises.stock.freeWhatRanOut(new Date())
          await expect.poll(async () => (await pool.query(WAITING)).rowCount, { timeout: 10_000 }).toBe(1)
        })
        await job
      })
      expect(await rowsOf(pool, order)).toEqual([{ ...line(small, 2), ends: false }])
      expect(await rowsOf(pool, left)).toEqual([])
      expect(await numbers([small])).toEqual([[5, 2]])
    })
  })

  describe('and two who want the same sizes', () => {
    it.each<[string, (lines: { variantId: string; pieces: number }[], bag: string) => Promise<void>]>([
      ['a checkout', (lines) => promises.open(randomUUID(), lines)],
      ['a purchase', (lines, bag) => promises.buy(bag, randomUUID(), lines)],
      ['a bag that is given up', (_, bag) => promises.leave(bag)],
      ['a checkout that no longer wants the first', ([other], bag) => promises.open(bag, [other!])],
      ['the job', () => promises.stock.freeWhatRanOut(new Date())],
    ])('never wait in a circle: %s takes them by their ids', async (_, act) => {
      const { ids } = await coat(5, 5, 5)
      const [first, , last] = ids.toSorted() as [string, string, string]
      const bag = randomUUID()
      await promises.open(bag, [line(last, 1), line(first, 1)])
      await letItRunOut(pool, bag)
      // Written again, the line of the first one lies behind the others in the table. That is the order without a word.
      await pool.query('UPDATE stock SET low_level = low_level + 1 WHERE variant_id = $1', [first])
      await whileItWaits(
        pool,
        `SELECT id FROM stock WHERE variant_id = '${last}' FOR UPDATE`,
        () => act([line(last, 1), line(first, 1)], bag),
        async () => {
          const isFree = 'SELECT id FROM stock WHERE variant_id = $1 FOR UPDATE SKIP LOCKED'
          expect((await pool.query(isFree, [first])).rowCount).toBe(0)
        },
      )
    })

    it('both get them, in whatever order they ask', async () => {
      const { ids } = await coat(5, 5, 5)
      const lines = ids.map((id) => line(id, 1))
      const hold = `SELECT id FROM stock WHERE variant_id = '${ids.toSorted()[0]}' FOR UPDATE`
      await savesDuring(pool, hold, [
        () => promises.open(randomUUID(), lines),
        () => promises.open(randomUUID(), lines.toReversed()),
      ])

      expect(await numbers(ids)).toEqual(ids.map(() => [5, 2]))
    })
  })

  describe('and what staff do', () => {
    it('no promised piece can be damaged, and every free one can', async () => {
      const { ids } = await coat(5, 0, 0)
      const [small] = ids
      await promises.open(randomUUID(), [line(small, 3)])
      const tooMany = await change('damaged', line(small, 3))

      expect(tooMany.statusCode).toBe(409)
      expect(tooMany.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'not-enough' }] })
      const answer = await change('damaged', line(small, 2))
      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toEqual({ lines: [{ variantId: small, pieces: 3, promised: 3, lowLevel: 2 }] })
      expect((await change('received', line(small, 1))).statusCode).toBe(200)
      expect(await numbers([small])).toEqual([[4, 3]])
    })

    it('a count below the promised pieces is refused, and first of all when the number has changed', async () => {
      const { ids } = await coat(5, 5, 5)
      const [small, medium, large] = ids
      await promises.open(randomUUID(), [line(small, 4), line(medium, 4), line(large, 4)])
      const answer = await change(
        'counted',
        { ...line(small, 3), seen: 5 },
        { ...line(medium, 3), seen: 6 },
        { ...line(large, 4), seen: 5 },
        { ...line(randomUUID(), 3), seen: 5 },
      )

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [
          { field: '/lines/0/pieces', code: 'promised' },
          { field: '/lines/1/pieces', code: 'changed' },
          { field: '/lines/3/variantId', code: 'unknown' },
        ],
      })
      expect((await change('counted', { ...line(large, 4), seen: 5 })).statusCode).toBe(200)
      expect(await numbers(ids)).toEqual([
        [5, 4],
        [5, 4],
        [4, 4],
      ])
    })

    it('a file is told the same, at the number that is too small', async () => {
      const { ids, codes } = await coat(5, 0, 0)
      const bag = randomUUID()
      await promises.open(bag, [line(ids[0], 4)])
      const wrong = [{ field: '/2/pieces_new', code: 'promised' }]
      expect((await inFile('file/look', codes[0]!, 5, 3)).json<Import>().wrong).toEqual(wrong)
      expect((await inFile('file/look', codes[0]!, 6, 3)).json<Import>().wrong).toContainEqual({
        field: '/2/pieces',
        code: 'changed',
      })

      // It may also be promised only after somebody has looked.
      await promises.leave(bag)
      const { wrong: none, seen } = (await inFile('file/look', codes[0]!, 5, 3)).json<Import>()
      expect(none).toEqual([])
      await promises.open(bag, [line(ids[0], 4)])
      const answer = await inFile(`file?seen=${seen}`, codes[0]!, 5, 3)
      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({ fields: wrong })
      expect(await numbers([ids[0]])).toEqual([[5, 4]])
    })

    it('a count that waits for a promise is judged by what is there after it', async () => {
      const { ids } = await coat(5, 5, 0)
      const [small, medium] = ids
      const bag = randomUUID()
      await promises.open(bag, [line(small, 4)])
      const counts = (id: string) => () => change('counted', { ...line(id, 3), seen: 5 })
      const [gone] = await savesDuring(
        pool,
        `WITH gone AS (DELETE FROM promised_pieces WHERE holder = '${bag}')
         UPDATE stock SET promised = 0 WHERE variant_id = '${small}'`,
        [counts(small)],
      )
      const [come] = await savesDuring(
        pool,
        `WITH line AS (UPDATE stock SET promised = 4 WHERE variant_id = '${medium}' RETURNING variant_id, place_id)
         INSERT INTO promised_pieces (holder, variant_id, place_id, pieces) SELECT '${bag}', variant_id, place_id, 4 FROM line`,
        [counts(medium)],
      )

      expect(gone!.statusCode).toBe(200)
      expect(come!.statusCode).toBe(409)
      expect(come!.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'promised' }] })
    })

    it('the list of low stock looks at the free pieces, and shows both numbers', async () => {
      const { ids } = await coat(9, 4, 2)
      const [small, medium, large] = ids
      const low = async () => {
        const { variants } = (await app.inject('/api/admin/ziwi/low-stock?size=100')).json<{
          variants: { variantId: string; pieces: number; promised: number }[]
        }>()
        const mine = variants.filter(({ variantId }) => ids.includes(variantId))
        return mine.map(({ variantId, pieces, promised }) => [variantId, pieces, promised])
      }
      expect(await low()).toEqual([])
      const bag = randomUUID()
      await promises.open(bag, [line(small, 9), line(medium, 3), line(large, 1)])

      // The one without a free piece stands first, although more of it lie there than of any other.
      const [one, two] = [
        [medium, 4, 3],
        [large, 2, 1],
      ].toSorted(([a], [b]) => (a! < b! ? -1 : 1))
      expect(await low()).toEqual([[small, 9, 9], one, two])
      await promises.leave(bag)
      expect(await low()).toEqual([])
    })
  })

  describe('in the tables', () => {
    const promise = (holder: string, variantId: string, pieces: number) =>
      pool.query(
        `INSERT INTO promised_pieces (holder, variant_id, place_id, pieces) VALUES ($1, $2, (SELECT id FROM stock_place), $3)`,
        [holder, variantId, pieces],
      )

    it('are never more than there are, and never fewer than 0', async () => {
      const [small] = (await coat(5, 0, 0)).ids
      for (const promised of ['promised = 6', 'promised = -1', 'promised = 5, pieces = 4']) {
        const set = pool.query(`UPDATE stock SET ${promised} WHERE variant_id = '${small}'`)
        await expect(set).rejects.toMatchObject({ code: '23514' })
      }
    })

    it('are at least one, of a stock line that is there, and one row for each holder', async () => {
      const [small] = (await coat(5, 0, 0)).ids
      const bag = randomUUID()
      await expect(promise(bag, small, 0)).rejects.toMatchObject({ code: '23514' })
      await expect(promise(bag, randomUUID(), 1)).rejects.toMatchObject({ code: '23503' })
      await promise(bag, small, 1)
      await expect(promise(bag, small, 1)).rejects.toMatchObject({ code: '23505' })
      await pool.query('DELETE FROM promised_pieces WHERE holder = $1', [bag])
    })
  })
})
