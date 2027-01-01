import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { connect, createServer, type AddressInfo, type Socket } from 'node:net'
import type { LoggerService } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import { TestClock } from 'pg-boss'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest'
import { Database } from '../src/database/database.js'
import { fillIn } from '../src/fill-in.js'
import { jobsOf } from '../src/jobs.js'
import { JOBS, type Kind } from '../src/known-jobs.js'
import { BagService } from '../src/modules/bag/bag.service.js'
import { OrderService } from '../src/modules/order/order.service.js'
import { StockService } from '../src/modules/stock/stock.service.js'
import { WorkList, type Work } from '../src/work-list.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits } from './support/meeting.js'
import { expectSums, inMinutes, letItRunOut, promisesIn } from './support/promises.js'
import { atCheckout, buy, HERE } from './support/purchase.js'
import { appAddressOf, onServer } from './support/server.js'

const SECOND = 1_000
const MINUTE = 60 * SECOND
const DAY = 24 * 60 * MINUTE
/** A worker asks for jobs every two seconds. On a busy computer all takes longer. */
const SOON = { timeout: 15_000, interval: 100 }
/** For a test that waits so for more than one thing: it then says which one did not come. */
const LONG = { timeout: 120_000 }

/** Every line that the API logs from now on. */
function logOf(app: NestFastifyApplication) {
  const lines: string[] = []
  const keep = (...words: unknown[]) => lines.push(words.map(String).join(' '))
  app.useLogger({ log: keep, warn: keep, error: keep } satisfies LoggerService)
  return lines
}

/** A job of a test, which keeps what it was given. */
function noted(run: Work = () => Promise.resolve(), kind: Kind = {}) {
  const seen: Record<string, string>[] = []
  const work: Work = async (ids, isLastTry) => {
    seen.push(ids)
    await run(ids, isLastTry)
  }
  return { name: `noted-${randomUUID()}`, kind, work, seen }
}
type Noted = ReturnType<typeof noted>

/** A list that knows these jobs of a test and no other. */
const listFor = (url: string, known: Noted[], clock?: TestClock) =>
  new WorkList<string>(url, Object.fromEntries(known.map(({ name, kind }) => [name, kind])), clock)
const worksOf = (known: Noted[]) => Object.fromEntries(known.map(({ name, work }) => [name, work]))

/** The part of a list that ends it. */
type Ends = Pick<WorkList, 'beforeApplicationShutdown' | 'onApplicationShutdown'>
const stop = async (list: Ends) => {
  await list.beforeApplicationShutdown()
  await list.onApplicationShutdown()
}

describe('the list of work', { tags: ['database'] }, () => {
  const { url, ownUrl, pool } = useDatabase()
  let app: NestFastifyApplication
  let started: Ends[]
  let coats = 0
  let code: string

  /** A list with these jobs of a test. It ends with its test. */
  function newList(known: Noted[], clock?: TestClock) {
    const list = listFor(clock ? ownUrl : url, known, clock)
    started.push(list)
    return list
  }
  async function startList(known: Noted[], clock?: TestClock) {
    const list = newList(known, clock)
    await list.start(worksOf(known))
    return list
  }
  /** The list of the API that was started, with its own jobs. */
  async function startOurs(clock: TestClock) {
    const list = new WorkList(ownUrl, JOBS, clock)
    started.push(list)
    await list.start(jobsOf(app))
    return list
  }
  const add = (list: WorkList<string>, { name }: { name: string }, ids: Record<string, string> = {}) =>
    app.get(Database).save('', (tx) => list.add(name, ids, tx))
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
    // The clocks of these tests run ahead. What one of them left would keep the jobs of the next one from being due.
    await pool.query('DELETE FROM pgboss.schedule')
    await pool.query('UPDATE pgboss.version SET cron_on = NULL')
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
      const probe = noted()
      const [kept, undone] = [randomUUID(), randomUUID()]
      const list = await startList([probe])
      const failed = app.get(Database).save('', async (tx) => {
        await list.add(probe.name, { orderId: undone }, tx)
        throw new Error('its last step failed')
      })
      await expect(failed).rejects.toThrow('its last step failed')
      await app.get(Database).save('', async (tx) => {
        await list.add(probe.name, { orderId: kept }, tx)
        expect(await jobs(probe.name)).toEqual([])
      })

      const done = [{ state: 'completed', data: { orderId: kept }, output: null }]
      await expect.poll(() => jobs(probe.name), SOON).toEqual(done)
      expect(probe.seen).toEqual([{ orderId: kept }])
    })

    it('also where nobody does a job: it waits for whoever starts the list', async () => {
      const probe = noted()
      const orderId = randomUUID()
      await add(newList([probe]), probe, { orderId })
      expect(await jobs(probe.name)).toEqual([{ state: 'created', data: { orderId }, output: null }])

      await startList([probe])
      await expect.poll(() => probe.seen, SOON).toEqual([{ orderId }])
    })

    it('with ids and nothing else', async () => {
      const probe = noted()
      const wrong = add(newList([probe]), probe, { orderId: randomUUID(), to: 'amal@example.com' })
      await expect(wrong).rejects.toThrow('may hold ids only')
      expect(await jobs(probe.name)).toEqual([])
    })

    it('only under a name that the program knows', async () => {
      const list: WorkList = app.get(WorkList)
      // @ts-expect-error -- the check of the types refuses it as well, and this line proves that.
      const mistyped = app.get(Database).save('', (tx) => list.add('forget-browser', {}, tx))
      await expect(mistyped).rejects.toThrow('No job is named forget-browser')
      expect(await jobs('forget-browser')).toEqual([])
    })
  })

  it(
    'tries a job as often as it says and so long apart, also when its queue was there first, and tells the last try',
    LONG,
    async () => {
      const isLast: boolean[] = []
      const fails: Work = (_, isLastTry) => {
        isLast.push(isLastTry)
        return Promise.reject(new TypeError('never'))
      }
      const mail = noted(fails, { tries: { times: 3, apart: 60 } })
      // A purchase made the queue, with a list that was not started and that knew nothing of the tries.
      await add(newList([{ ...mail, kind: {} }]), mail)
      await pool.query('DELETE FROM pgboss.job WHERE name = $1', [mail.name])

      const clock = new TestClock()
      const list = await startList([mail], clock)
      await add(list, mail)
      const state = async () => (await jobs(mail.name))[0]?.state
      // The worker looks every two seconds of this clock, and each look asks the database. So the times here are short.
      const looked = async (seconds: number, tries: boolean[]) => {
        await clock.tick(seconds * SECOND)
        await expect.poll(() => isLast, SOON).toEqual(tries)
      }
      await looked(5, [false])
      await expect.poll(state, SOON).toBe('retry')
      await looked(45, [false])
      await looked(25, [false, false])
      await expect.poll(state, SOON).toBe('retry')
      await looked(45, [false, false])
      await looked(25, [false, false, true])
      await expect.poll(state, SOON).toBe('failed')
      await looked(130, [false, false, true])
    },
  )

  it(
    'tells the last try by the time too: a list that was busy or off does not begin the count anew',
    LONG,
    async () => {
      const isLast: boolean[] = []
      const fails: Work = (_, isLastTry) => {
        isLast.push(isLastTry)
        return Promise.reject(new TypeError('never'))
      }
      const late = noted(fails, { tries: { times: 3, apart: 60 } })
      await add(newList([late]), late)
      // Its last try was due after two minutes, and this one is the first.
      const clock = new TestClock(Date.now() + 130 * SECOND)
      await startList([late], clock)
      await clock.tick(5 * SECOND)
      await expect.poll(() => isLast, SOON).toEqual([true])
    },
  )

  it(
    'tries once more when a program was torn away in the last try, and that one is the last one too',
    LONG,
    async () => {
      const isLast: boolean[] = []
      const fails: Work = (_, isLastTry) => {
        isLast.push(isLastTry)
        return Promise.reject(new TypeError('never'))
      }
      const torn = noted(fails, { tries: { times: 3, apart: 100 } })
      await add(newList([torn]), torn)
      // What such a program leaves: the third try has begun, and nobody ended it.
      await pool.query(
        `UPDATE pgboss.job SET state = 'active', retry_count = 2, started_on = now() - interval '1 hour' WHERE name = $1`,
        [torn.name],
      )
      const clock = new TestClock()
      await startList([torn], clock)
      const state = async () => (await jobs(torn.name))[0]?.state
      await clock.tick(65 * SECOND)
      await expect.poll(state, SOON).toBe('retry')
      // The time of three tries is not over yet: only their number says that this is the last one.
      await clock.tick(105 * SECOND)
      await expect.poll(state, SOON).toBe('failed')
      await clock.tick(130 * SECOND)
      expect(isLast).toEqual([true])
    },
  )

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
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- so does pg-boss tell of some errors
    const plain = noted(() => Promise.reject({ message: words }))
    const log = logOf(app)
    const known = [refused, broken, row, plain]
    const list = await startList(known)
    for (const one of known) await add(list, one)

    const outputOf = async ({ name }: { name: string }) => (await jobs(name))[0]?.output
    await expect.poll(() => outputOf(refused), SOON).toEqual({ code: 'EENVELOPE' })
    await expect.poll(() => outputOf(broken), SOON).toEqual({ code: 'TypeError' })
    await expect.poll(() => outputOf(row), SOON).toEqual({ code: expect.stringMatching(/^[A-Z0-9_.]+$/) as string })
    await expect.poll(() => outputOf(plain), SOON).toEqual({ code: 'unknown' })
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
        await startOurs(clock)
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

      it('a line that cannot be freed keeps no other one from being freed, and the job says that it failed', async () => {
        await pool.query(`ALTER TABLE stock ADD CONSTRAINT stuck CHECK (variant_id <> '${ids[5]}' OR promised > 0)`)
        try {
          await expect(service.stock().freeWhatRanOut(new Date())).rejects.toThrow('stuck')
          expect(await stillPromised()).toEqual([ids[5]])
        } finally {
          await pool.query('ALTER TABLE stock DROP CONSTRAINT stuck')
        }
        await service.stock().freeWhatRanOut(new Date())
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

      // Tunis is an hour before UTC.
      const clock = new TestClock(new Date(new Date(Date.now() + DAY).setUTCHours(2, 28, 50, 0)))
      const list = await startOurs(clock)
      await clock.tick(55 * SECOND)
      expect([await jobs('delete-old-bags'), await jobs('forget-browsers')]).toEqual([[], []])
      expect(await isThere(opened.key)).toBe(true)

      await clock.tick(40 * SECOND)
      await expect.poll(() => isThere(opened.key), SOON).toBe(false)
      await expect.poll(() => fingerprintOf(order.opened.key), SOON).toBe(null)
      await stop(list)

      // Then the API stands still for two nights. What it missed is done once, by day, and not twice.
      const late = await atCheckout(app, [[code, 2]])
      await touchedAgo(late.opened.key, 30 * DAY + MINUTE)
      const later = new TestClock(clock.now() + 3 * DAY - 12 * 60 * MINUTE)
      await startOurs(later)
      await later.tick(75 * SECOND)
      await expect.poll(() => isThere(late.opened.key), SOON).toBe(false)
      expect(await jobs('delete-old-bags')).toHaveLength(2)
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

    it('a bag that cannot be deleted keeps no other one from going, and the job says that it failed', async () => {
      const spare = `SPARE-${coats}`
      const variants = [{ size: 'M', code: spare, prices: inEachCurrency(5900) }]
      await fillIn(app, plainProduct(`Spare ${coats}`, { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 1)
      const [stuck, old] = [await atCheckout(app, [[code, 2]]), await atCheckout(app, [[spare, 1]])]
      for (const { opened } of [stuck, old]) await touchedAgo(opened.key, 31 * DAY)
      const line = `(SELECT id FROM variant WHERE code = '${code}')`
      const { rows } = await pool.query<{ id: string }>(`SELECT ${line} AS id`)
      await pool.query(`ALTER TABLE stock ADD CONSTRAINT stuck CHECK (variant_id <> '${rows[0]!.id}' OR promised > 0)`)
      try {
        await expect(service.bags().deleteOld(new Date())).rejects.toThrow('stuck')
        expect([await isThere(stuck.opened.key), await isThere(old.opened.key)]).toEqual([true, false])
      } finally {
        await pool.query('ALTER TABLE stock DROP CONSTRAINT stuck')
      }
      await service.bags().deleteOld(new Date())
      expect(await isThere(stuck.opened.key)).toBe(false)
    })

    it('all old bags go, however many there are', async () => {
      const many = `INSERT INTO bag (fingerprint, country, changed_at)
        SELECT 'many-' || at, 'tn', now() - interval '31 days' FROM generate_series(1, 5) AS at`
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
    // One of ours, because this is the list of the API itself. Tests before this one did it too.
    const name = 'delete-old-bags'
    await pool.query('DELETE FROM pgboss.job WHERE name = $1', [name])
    const list = other.get(WorkList)
    const addSlow = () => other.get(Database).save('', (tx) => list.add(name, {}, tx))
    await list.start({ [name]: slow.work })
    await addSlow()
    await expect.poll(() => slow.seen.length, SOON).toBe(1)

    const closed = other.close().then(() => order.push('the API'))
    await addSlow()
    // Longer than a worker needs to ask for the next job.
    await new Promise((resolve) => setTimeout(resolve, 2_500))
    expect(order).toEqual([])
    finish()
    await closed

    expect(order).toEqual(['the job', 'the API'])
    expect((await jobs(name)).map(({ state }) => state).toSorted()).toEqual(['completed', 'created'])
    const connections = `SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND application_name LIKE 'pgboss%' AND backend_start > $1`
    await expect.poll(async () => (await pool.query(connections, [from])).rowCount, SOON).toBe(0)
  })
})

describe('the list of work, when the database is not there', { tags: ['database'] }, () => {
  const name = `ziwi_test_${randomBytes(6).toString('hex')}`
  let app: NestFastifyApplication
  let log: string[]
  let list: WorkList<string>
  const probe = noted()

  const about = (words: string) => log.filter((line) => line.includes(words)).length
  /** As when the server of the database goes away: every connection breaks, and no new one comes. */
  const cutOff = async () => {
    await onServer(`ALTER DATABASE ${name} ALLOW_CONNECTIONS false`)
    await onServer(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}'`)
  }
  const isDone = async () => {
    const before = probe.seen.length
    await expect
      .poll(
        async () => {
          await app
            .get(Database)
            .save('', (tx) => list.add(probe.name, {}, tx))
            .catch(() => undefined)
          return probe.seen.length
        },
        { timeout: 30_000, interval: 500 },
      )
      .toBeGreaterThan(before)
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: appAddressOf(name) })
    log = logOf(app)
    // Without our own jobs: a run of one that meets the end of the database would write a line too.
    list = listFor(appAddressOf(name), [probe])
  }, 60_000)
  afterAll(async () => {
    await stop(list)
    await app.close()
    await onServer(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
  }, 60_000)

  it(
    'the API starts, and the jobs are done once it is there. When it goes away they go on by themselves',
    { timeout: 90_000 },
    async () => {
      await list.start(worksOf([probe]))
      expect((await app.inject('/api/health/live')).statusCode).toBe(200)
      expect((await app.inject('/api/health/ready')).statusCode).toBe(503)
      expect([about('has trouble'), about('goes on.')]).toEqual([1, 0])

      await onServer(`CREATE DATABASE ${name} TEMPLATE ${inject('builtDatabase')}`)
      await isDone()
      expect([about('has trouble'), about('goes on.')]).toEqual([1, 1])

      await cutOff()
      // Long enough for each worker to ask three times.
      await new Promise((resolve) => setTimeout(resolve, 6_000))
      expect((await app.inject('/api/health/live')).statusCode).toBe(200)
      expect([about('has trouble'), about('goes on.')]).toEqual([2, 1])

      await onServer(`ALTER DATABASE ${name} ALLOW_CONNECTIONS true`)
      await isDone()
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
      await list.beforeApplicationShutdown()
      expect(performance.now() - from).toBeLessThan(5_000)
    },
  )
})

/** Stands between a program and PostgreSQL. `hang()`: it still takes connections and all that comes, and nothing comes back. */
async function standIn() {
  let isHanging = false
  const sockets = new Set<Socket>()
  const server = createServer((from) => {
    const to = connect(5435, '127.0.0.1')
    const pass = (one: Socket, other: Socket) => {
      sockets.add(one)
      one.on('data', (part) => isHanging || other.write(part))
      one.on('error', () => other.destroy())
      one.on('close', () => other.destroy())
    }
    pass(from, to)
    pass(to, from)
  })
  await once(server.listen(0, '127.0.0.1'), 'listening')
  return {
    port: (server.address() as AddressInfo).port,
    hang: () => (isHanging = true),
    goOn: () => (isHanging = false),
    close: () => {
      for (const socket of sockets) socket.destroy()
      server.close()
    },
  }
}

describe('the list of work, when the database takes a connection and then hangs', { tags: ['database'] }, () => {
  const { url } = useDatabase()

  it('says so once, goes on when it answers again, and ends all the same', { timeout: 120_000 }, async () => {
    const between = await standIn()
    const through = new URL(url)
    through.port = String(between.port)
    const app = await startApp({ DATABASE_URL: url })
    const log = logOf(app)
    const about = (words: string) => log.filter((line) => line.includes(words)).length
    const probe = noted()
    const list = listFor(through.href, [probe])
    try {
      await list.start(worksOf([probe]))
      between.hang()
      await expect.poll(() => about('has trouble'), { timeout: 20_000 }).toBe(1)

      between.goOn()
      await expect
        .poll(
          async () => {
            await app
              .get(Database)
              .save('', (tx) => list.add(probe.name, {}, tx))
              .catch(() => undefined)
            return probe.seen.length
          },
          { timeout: 30_000, interval: 500 },
        )
        .toBeGreaterThan(0)
      expect([about('has trouble'), about('goes on.')]).toEqual([1, 1])

      between.hang()
      const from = performance.now()
      await stop(list)
      expect(performance.now() - from).toBeLessThan(20_000)
    } finally {
      between.close()
      await stop(list)
      await app.close()
    }
  })
})
