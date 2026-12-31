import { randomBytes, randomUUID } from 'node:crypto'
import type { LoggerService } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import { TestClock } from 'pg-boss'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest'
import { Database } from '../src/database/database.js'
import { fillIn } from '../src/fill-in.js'
import { jobsOf } from '../src/jobs.js'
import { BagService } from '../src/modules/bag/bag.service.js'
import { OrderService } from '../src/modules/order/order.service.js'
import { StockService } from '../src/modules/stock/stock.service.js'
import { WorkList, type Job } from '../src/work-list.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits } from './support/meeting.js'
import { expectSums, inMinutes, letItRunOut, promisesIn } from './support/promises.js'
import { atCheckout, buy, HERE } from './support/purchase.js'
import { addressOf, onServer } from './support/server.js'

const SECOND = 1_000
const MINUTE = 60 * SECOND
const DAY = 24 * 60 * MINUTE
/** A worker asks for jobs every two seconds. On a busy computer all takes longer. */
const SOON = { timeout: 15_000, interval: 100 }
/** For a test that waits so for more than one thing: it then says which one did not come. */
const LONG = { timeout: 60_000 }

/** Every line that the API logs from now on. */
function logOf(app: NestFastifyApplication) {
  const lines: string[] = []
  const keep = (...words: unknown[]) => lines.push(words.map(String).join(' '))
  app.useLogger({ log: keep, warn: keep, error: keep } satisfies LoggerService)
  return lines
}

/** A job that only keeps what it was given. */
function noted(run: Job['run'] = () => Promise.resolve()) {
  const seen: Record<string, string>[] = []
  const name = `noted-${randomUUID()}`
  const job: Job = {
    name,
    run: async (ids) => {
      seen.push(ids)
      await run(ids)
    },
  }
  return { name, job, seen }
}

describe('the list of work', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let started: WorkList[]
  let coats = 0
  let code: string

  /** The list of an API that was started, with these jobs. It ends with its test. */
  async function startList(jobs: Job[], clock?: TestClock) {
    const list = new WorkList(url, clock)
    started.push(list)
    await list.start(jobs)
    return list
  }
  const stop = async (list: WorkList) => {
    await list.beforeApplicationShutdown()
    await list.onApplicationShutdown()
  }
  const add = (name: string, ids: Record<string, string> = {}, api = app) =>
    api.get(Database).save('', (tx) => api.get(WorkList).add(name, ids, tx))
  const jobs = async (name: string) =>
    (
      await pool.query<{ state: string; data: object; output: object | null }>(
        'SELECT state, data, output FROM pgboss.job WHERE name = $1',
        [name],
      )
    ).rows
  const promised = async (of = code, from: Pool = pool) => {
    const number = 'SELECT promised FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = $1)'
    return (await from.query<{ promised: number }>(number, [of])).rows[0]!.promised
  }
  const service = {
    stock: () => app.get(StockService, { strict: false }),
    bags: () => app.get(BagService, { strict: false }),
    orders: () => app.get(OrderService, { strict: false }),
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  beforeEach(async () => {
    started = []
    coats += 1
    code = `COAT-${coats}`
    const variants = [{ size: 'M', code, prices: inEachCurrency(5900) }]
    await fillIn(app, plainProduct(`Coat ${coats}`, { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 9)
  })
  afterEach(async () => {
    await Promise.all(started.map(stop))
    app.useLogger(false)
    await expectSums(pool)
  })
  afterAll(() => app.close())

  describe('takes a job in the transaction of the caller', () => {
    it('and does it when that is kept, with its ids. Of one that is undone nothing is there, and it never runs', async () => {
      const { name, job, seen } = noted()
      const [kept, undone] = [randomUUID(), randomUUID()]
      await startList([job])
      const failed = app.get(Database).save('', async (tx) => {
        await app.get(WorkList).add(name, { orderId: undone }, tx)
        throw new Error('its last step failed')
      })
      await expect(failed).rejects.toThrow('its last step failed')
      await app.get(Database).save('', async (tx) => {
        await app.get(WorkList).add(name, { orderId: kept }, tx)
        expect(await jobs(name)).toEqual([])
      })

      await expect.poll(() => jobs(name), SOON).toEqual([{ state: 'completed', data: { orderId: kept }, output: null }])
      expect(seen).toEqual([{ orderId: kept }])
    })

    it('also where nobody does a job: it waits for whoever starts the list', async () => {
      const { name, job, seen } = noted()
      const orderId = randomUUID()
      await add(name, { orderId })
      expect(await jobs(name)).toEqual([{ state: 'created', data: { orderId }, output: null }])

      await startList([job])
      await expect.poll(() => seen, SOON).toEqual([{ orderId }])
    })

    it('with ids and nothing else', async () => {
      const { name } = noted()
      await expect(add(name, { orderId: randomUUID(), to: 'amal@example.com' })).rejects.toThrow('may hold ids only')
      expect(await jobs(name)).toEqual([])
    })
  })

  it('is not started with the API of a test: only `main.ts` starts it', async () => {
    const other = await startApp({ DATABASE_URL: url })
    const connections = `SELECT application_name FROM pg_stat_activity
      WHERE datname = current_database() AND application_name LIKE 'pgboss:%'`
    try {
      expect((await pool.query(connections)).rows).toEqual([])
      await startList([])
      // One that is started is seen, so the question above is the right one.
      expect((await pool.query(connections)).rows).not.toEqual([])
    } finally {
      await other.close()
    }
  })

  it('keeps of an error its code, or its class, and never its words: neither in the log nor in the job', async () => {
    const words = '550 <amal@example.com> does not live here'
    const refused = noted(() => Promise.reject(Object.assign(new TypeError(words), { code: 'EENVELOPE' })))
    const broken = noted(() => Promise.reject(new TypeError(words, { cause: new Error(words) })))
    const row = noted(async () => {
      await app.get(Database).save('', async (tx) => {
        await tx.orm.public.Bag.where({ id: words }).deleteAll()
      })
    })
    const log = logOf(app)
    await startList([refused.job, broken.job, row.job])
    for (const { name } of [refused, broken, row]) await add(name)

    const outputOf = async ({ name }: { name: string }) => (await jobs(name))[0]?.output
    await expect.poll(() => outputOf(refused), SOON).toEqual({ code: 'EENVELOPE' })
    await expect.poll(() => outputOf(broken), SOON).toEqual({ code: 'TypeError' })
    await expect.poll(() => outputOf(row), SOON).toEqual({ code: expect.stringMatching(/^[A-Z0-9_.]+$/) as string })
    const all = log.join('\n')
    expect(all).toContain(`The job ${refused.name} failed: EENVELOPE`)
    expect(all).toContain('work.test.ts')
    expect(all).not.toContain('example.com')
  })

  describe('each minute', () => {
    it(
      'frees what ran out, also while the API stood still. What an order has taken over stays, however old it is',
      LONG,
      async () => {
        const bought = await atCheckout(app, [[code, 2]])
        const left = await atCheckout(app, [[code, 3]])
        const open = await atCheckout(app, [[code, 1]])
        // All of it was long ago when the order was made, and the order is a day old by now.
        await letItRunOut(pool, bought.opened.key)
        expect((await bought.press()).statusCode).toBe(200)
        const aDayAgo = new Date(Date.now() - DAY)
        await pool.query('UPDATE "order" SET ordered_at = $2 WHERE key = $1', [bought.opened.key, aDayAgo])
        await letItRunOut(pool, left.opened.key)
        expect(await promised()).toBe(6)

        const clock = new TestClock()
        await startList(jobsOf(app), clock)
        expect(await promised()).toBe(6)
        await clock.tick(75 * SECOND)
        await expect.poll(() => promised(), SOON).toBe(3)
        const { rows } = await pool.query('SELECT pieces FROM promised_pieces WHERE holder = $1', [open.opened.key])
        expect(rows).toEqual([{ pieces: 1 }])

        // And again in the next minute.
        await letItRunOut(pool, open.opened.key)
        await clock.tick(75 * SECOND)
        await expect.poll(() => promised(), SOON).toBe(2)
      },
    )

    describe('when many ran out', () => {
      let ids: string[]
      const lineOf = (id: string) => `SELECT 1 FROM stock WHERE variant_id = '${id}' FOR UPDATE`
      const stillPromised = async () =>
        (
          await pool.query<{ id: string }>(
            'SELECT variant_id AS id FROM stock WHERE variant_id = ANY($1) AND promised > 0 ORDER BY 1',
            [ids],
          )
        ).rows.map(({ id }) => id)

      beforeEach(async () => {
        // The list of sizes has four. Here one product has 60.
        await pool.query(`INSERT INTO size (name, place) SELECT 'N' || at, 10 + at FROM generate_series(0, 59) AS at
          ON CONFLICT DO NOTHING`)
        const sizes = Array.from({ length: 60 }, (_, at) => ({
          size: `N${at}`,
          code: `MANY-${coats}-${at}`,
          prices: inEachCurrency(5900),
        }))
        const colours = [{ texts: { en: { name: 'Navy' } }, variants: sizes }]
        await fillIn(app, plainProduct(`Many ${coats}`, { colours }), 2)
        const known = await pool.query<{ id: string }>('SELECT id FROM variant WHERE code LIKE $1 ORDER BY id', [
          `MANY-${coats}-%`,
        ])
        ids = known.rows.map(({ id }) => id)
        await promisesIn(app).open(
          randomUUID(),
          ids.map((variantId) => ({ variantId, pieces: 1 })),
          inMinutes(-1),
        )
      })

      it('it frees some after the others, and lets go of those before it takes the next', async () => {
        await whileItWaits(
          pool,
          lineOf(ids.at(-1)!),
          () => service.stock().freeWhatRanOut(new Date()),
          async () => {
            expect(await stillPromised()).toEqual(ids.slice(50))
            const free = await pool.query('SELECT 1 FROM stock WHERE variant_id = ANY($1) FOR UPDATE SKIP LOCKED', [
              ids.slice(0, 50),
            ])
            expect(free.rowCount).toBe(50)
          },
        )
        expect(await stillPromised()).toEqual([])
      })

      it('a buyer who wants one of them at that moment gets it, although the job has to wait for another', async () => {
        const other = await pool.connect()
        try {
          await other.query('BEGIN')
          await other.query(lineOf(ids[5]!))
          const job = service.stock().freeWhatRanOut(new Date())
          job.catch(() => undefined)
          const isFree = 'SELECT 1 FROM stock WHERE variant_id = $1 FOR UPDATE SKIP LOCKED'
          await expect.poll(async () => (await pool.query(isFree, [ids[0]])).rowCount, SOON).toBe(0)

          const from = performance.now()
          await promisesIn(app).open(randomUUID(), [{ variantId: ids[0]!, pieces: 1 }])
          // A buyer is refused after 4 seconds.
          expect(performance.now() - from).toBeLessThan(3_000)
          await expect(job).rejects.toMatchObject({ message: 'This is being saved elsewhere.' })
        } finally {
          other.release(true)
        }
        await service.stock().freeWhatRanOut(new Date())
        expect(await stillPromised()).toEqual([ids[0]])
      })
    })
  })

  describe('each night', () => {
    const fingerprintOf = async (key: string) =>
      (await pool.query<{ is: string | null }>('SELECT fingerprint AS is FROM "order" WHERE key = $1', [key])).rows[0]!
        .is
    const touchedAgo = (key: string, time: number) =>
      pool.query('UPDATE bag SET changed_at = $2 WHERE id = $1', [key, new Date(Date.now() - time)])
    const orderedAgo = (key: string, time: number) =>
      pool.query('UPDATE "order" SET ordered_at = $2 WHERE key = $1', [key, new Date(Date.now() - time)])
    const isThere = async (key: string) => (await pool.query('SELECT 1 FROM bag WHERE id = $1', [key])).rowCount === 1

    it('at half past three in Tunis, it deletes old bags and empties the fingerprint of old orders', LONG, async () => {
      const { opened } = await atCheckout(app, [[code, 2]])
      const order = await buy(app, [[code, 1]])
      await touchedAgo(opened.key, 30 * DAY + MINUTE)
      await orderedAgo(order.opened.key, 30 * DAY + MINUTE)

      // Without this, a night that lies between the test before and this one is done at once: whether one does hangs on the hour.
      await pool.query('DELETE FROM pgboss.schedule')
      // Tunis is an hour before UTC.
      const clock = new TestClock(new Date(new Date(Date.now() + DAY).setUTCHours(2, 27, 30, 0)))
      const nightly = jobsOf(app).filter(({ name }) => name === 'forget-by-night')
      const list = await startList(nightly, clock)
      await clock.tick(2 * MINUTE)
      expect(await jobs('forget-by-night')).toEqual([])
      expect(await isThere(opened.key)).toBe(true)

      await clock.tick(75 * SECOND)
      await expect.poll(() => isThere(opened.key), SOON).toBe(false)
      expect(await fingerprintOf(order.opened.key)).toBe(null)
      await stop(list)

      // Then the API stands still for two nights. What it missed is done once, by day, and not twice.
      const late = await atCheckout(app, [[code, 2]])
      await touchedAgo(late.opened.key, 30 * DAY + MINUTE)
      const later = new TestClock(clock.now() + 3 * DAY - 12 * 60 * MINUTE)
      await startList(nightly, later)
      await later.tick(75 * SECOND)
      await expect.poll(() => isThere(late.opened.key), SOON).toBe(false)
      expect(await jobs('forget-by-night')).toHaveLength(2)
    })

    it('a bag goes 30 days after its last change, with its lines, and what it promised is free first', async () => {
      const old = await atCheckout(app, [[code, 2]])
      const young = await atCheckout(app, [[code, 3]])
      await touchedAgo(old.opened.key, 30 * DAY + MINUTE)
      await touchedAgo(young.opened.key, 30 * DAY - MINUTE)
      await service.bags().deleteOld(new Date())

      expect([await isThere(old.opened.key), await isThere(young.opened.key)]).toEqual([false, true])
      expect((await pool.query('SELECT 1 FROM bag_line WHERE bag_id = $1', [old.opened.key])).rowCount).toBe(0)
      expect(await promised()).toBe(3)
    })

    it('a bag that somebody changes at that moment stays', async () => {
      const { opened } = await atCheckout(app, [[code, 2]])
      await touchedAgo(opened.key, 31 * DAY)
      const change = `UPDATE bag SET changed_at = now() WHERE id = '${opened.key}'`
      await savesDuring(pool, change, [() => service.bags().deleteOld(new Date())])

      expect(await isThere(opened.key)).toBe(true)
      expect(await promised()).toBe(2)
    })

    it('all old bags go, however many there are', async () => {
      const many = `INSERT INTO bag (fingerprint, country, changed_at)
        SELECT 'many-' || at, 'tn', now() - interval '31 days' FROM generate_series(1, 230) AS at`
      await pool.query(many)
      await service.bags().deleteOld(new Date())

      expect((await pool.query("SELECT 1 FROM bag WHERE fingerprint LIKE 'many-%'")).rowCount).toBe(0)
    })

    it('an order loses its fingerprint after 30 days and nothing else, and an order of yesterday keeps it', async () => {
      const [old, young] = [await buy(app, [[code, 1]]), await buy(app, [[code, 1]])]
      await orderedAgo(old.opened.key, 30 * DAY + MINUTE)
      await orderedAgo(young.opened.key, 30 * DAY - MINUTE)
      const all = async () =>
        (await pool.query<{ key: string }>('SELECT * FROM "order" WHERE key = ANY($1)', [[old, young].map(keyOf)])).rows
      const before = await all()
      await service.orders().forgetBrowsers(new Date())

      const expected = before.map((row) => (row.key === keyOf(old) ? { ...row, fingerprint: null } : row))
      expect((await all()).toSorted(byKey)).toEqual(expected.toSorted(byKey))
      // Its pieces stay promised to it.
      expect(await promised()).toBe(2)
    })
    const keyOf = ({ opened }: { opened: { key: string } }) => opened.key
    const byKey = (a: { key: string }, b: { key: string }) => a.key.localeCompare(b.key)
  })

  it('does nothing twice when two APIs run the same job at the same moment', async () => {
    const [old, left] = [await atCheckout(app, [[code, 2]]), await atCheckout(app, [[code, 3]])]
    await letItRunOut(pool, left.opened.key)
    const held = `SELECT 1 FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = '${code}') FOR UPDATE`
    const free = () => service.stock().freeWhatRanOut(new Date())
    await savesDuring(pool, held, [free, free])
    expect(await promised()).toBe(2)

    await pool.query("UPDATE bag SET changed_at = now() - interval '31 days' WHERE id = $1", [old.opened.key])
    const forget = () => service.bags().deleteOld(new Date())
    await savesDuring(pool, `SELECT 1 FROM bag WHERE id = '${old.opened.key}' FOR UPDATE`, [forget, forget])
    expect(await promised()).toBe(0)
    expect((await buyerSees(old.buyer.cookie)).lines).toEqual([])
  })
  const buyerSees = (cookie: string) => browser(app, cookie, HERE.country).read()

  it('ends with the API: it waits for the job that has begun, takes no other, and leaves no connection', async () => {
    // The first one of this file may still have a connection of its own.
    const from = (await pool.query<{ now: string }>('SELECT now()::text AS now')).rows[0]!.now
    const other = await startApp({ DATABASE_URL: url })
    const order: string[] = []
    let finish = () => undefined as void
    const isLetGo = new Promise<void>((resolve) => (finish = resolve))
    const slow = noted(async () => {
      await isLetGo
      // It still has the database, which closes after the list.
      await other.get(Database).ping()
      order.push('the job')
    })
    await other.get(WorkList).start([slow.job])
    await add(slow.name, {}, other)
    await expect.poll(() => slow.seen.length, SOON).toBe(1)

    const closed = other.close().then(() => order.push('the API'))
    await add(slow.name, {}, other)
    // Longer than a worker needs to ask for the next job.
    await new Promise((resolve) => setTimeout(resolve, 2_500))
    expect(order).toEqual([])
    finish()
    await closed

    expect(order).toEqual(['the job', 'the API'])
    expect((await jobs(slow.name)).map(({ state }) => state).toSorted()).toEqual(['completed', 'created'])
    const connections = `SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND application_name LIKE 'pgboss%' AND backend_start > $1`
    await expect.poll(async () => (await pool.query(connections, [from])).rowCount, SOON).toBe(0)
  })
})

describe('the list of work, when the database is not there', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  let app: NestFastifyApplication
  let log: string[]

  const about = (words: string) => log.filter((line) => line.includes(words)).length
  /** As when the server of the database goes away: every connection breaks, and no new one comes. */
  const cutOff = async () => {
    await onServer(`ALTER DATABASE ${name} ALLOW_CONNECTIONS false`)
    await onServer(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}'`)
  }
  const isDone = async (probe: ReturnType<typeof noted>) => {
    const before = probe.seen.length
    await expect
      .poll(
        async () => {
          await app
            .get(Database)
            .save('', (tx) => app.get(WorkList).add(probe.name, {}, tx))
            .catch(() => undefined)
          return probe.seen.length
        },
        { timeout: 30_000, interval: 500 },
      )
      .toBeGreaterThan(before)
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: addressOf(name) })
    log = logOf(app)
  }, 60_000)
  afterAll(async () => {
    await app.close()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 60_000)

  it(
    'the API starts, and the jobs are done once it is there. When it goes away they go on by themselves',
    { timeout: 90_000 },
    async () => {
      const probe = noted()
      await app.get(WorkList).start([...jobsOf(app), probe.job])
      expect((await app.inject('/api/health/live')).statusCode).toBe(200)
      expect((await app.inject('/api/health/ready')).statusCode).toBe(503)
      expect([about('has trouble'), about('goes on.')]).toEqual([1, 0])

      await onServer(`CREATE DATABASE ${name} TEMPLATE ${inject('builtDatabase')}`)
      await isDone(probe)
      expect([about('has trouble'), about('goes on.')]).toEqual([1, 1])

      await cutOff()
      // Long enough for each worker to ask three times.
      await new Promise((resolve) => setTimeout(resolve, 6_000))
      expect((await app.inject('/api/health/live')).statusCode).toBe(200)
      expect([about('has trouble'), about('goes on.')]).toEqual([2, 1])

      await onServer(`ALTER DATABASE ${name} ALLOW_CONNECTIONS true`)
      await isDone(probe)
      // And no other line: a failed look for jobs, every two seconds, is not one.
      const [trouble, over] = [
        /^The list of work has trouble, and goes on by itself when it is over: /,
        /^The list of work goes on\./,
      ]
      const lines = log.filter((line) => line.endsWith('WorkList'))
      expect(lines).toEqual([trouble, over, trouble, over].map((line) => expect.stringMatching(line) as string))

      // Without a database it also ends, and soon.
      await cutOff()
      const from = performance.now()
      await app.get(WorkList).beforeApplicationShutdown()
      expect(performance.now() - from).toBeLessThan(5_000)
    },
  )
})
