import { setTimeout as pause } from 'node:timers/promises'
import { Logger, type BeforeApplicationShutdown, type OnApplicationShutdown } from '@nestjs/common'
import { param } from '@prisma/orm-postgres/runtime'
import {
  PgBoss,
  systemClock,
  type Clock,
  type ConstructorOptions,
  type Db,
  type JobResult,
  type JobWithMetadata,
} from 'pg-boss'
import type { Transaction } from './database/database.js'
import { idHere } from './database/shop-pool.js'
import type { JobName, Kind } from './known-jobs.js'
import { withoutWords } from './problem-details.js'

/** What a job holds: ids. pg-boss keeps a finished one for 7 days, so nothing of a person may lie there (docs/adr/0035). */
type Ids = Record<string, string>
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** What failed, and in which shops: each gets a line in the log. */
export class FailedInShops extends Error {
  constructor(readonly failures: { shop: string; error: unknown }[]) {
    super(failures.map(({ error }) => withoutWords(error).code).join(', '))
  }
}

/**
 * Does one job. `ids` has that of its shop, as `shop`, unless it comes by the clock: then it is for all shops. It may run twice,
 * also at the same moment in two APIs, so it looks first what is still to do. `isLastTry`: when it fails now, it is not tried
 * again. When the program is torn away in the last try, one more comes, which is the last too.
 */
export type Work = (ids: Ids, isLastTry: boolean) => Promise<void>

/** The one clock for "each night". Tunis has no summer time, so no night has its hour twice, or not at all. */
const TIME_ZONE = 'Africa/Tunis'
/** So often the list looks whether a job is due, in seconds. */
const LOOKS_EVERY = 10
/** So long it waits before it tries again to begin, in milliseconds. */
const TRIES_AGAIN = 5_000
/** So long PostgreSQL may take for an answer, in milliseconds. One that hangs never says no, and the end would wait for it. */
const PATIENCE = 5_000

/**
 * So long the end waits for a job that has begun, in milliseconds. Longer than an e-mail takes (`LONGEST` in `mail/mailer.ts`) with
 * the save after it: torn away in between, it would go out twice. pg-boss by itself waits for 30 seconds.
 */
const ENDS = 2 * 60_000

/**
 * So many tries more than ours are known to pg-boss. It gives a job out again when its program was torn away, a quarter of
 * an hour after the try began. In the last try nobody would say otherwise how the job ended.
 */
const SPARE = 10

/**
 * For the jobs of one shop. Two lines take them, and while one has a job of a shop the other takes none of the same: so the many of
 * one shop, or those that fail again and again, hold up no other one. Two such shops at once can, until theirs are done or failed.
 * It is counted in this program alone (`local`): pg-boss would count the job of a program that was torn away for a quarter of an
 * hour, and the whole shop would wait for it. Who finds a job asks for the next one at once, not two seconds later.
 */
const LINES = { localConcurrency: 2, localGroupConcurrency: 1, burstWhenBatchFull: true }

/** The work that nobody waits for. pg-boss keeps it in PostgreSQL, and no other file here knows that (docs/adr/0011). */
export class WorkList<Name extends string = JobName> implements BeforeApplicationShutdown, OnApplicationShutdown {
  private readonly logger = new Logger(WorkList.name)
  private readonly end = new AbortController()
  private beginning: Promise<void> | undefined
  /** Does the jobs, at most two connections. */
  private worker: PgBoss | undefined
  /** Writes a job, one connection. It stands apart, so that `add` needs no worker: neither in a test nor before there is one. */
  private writer: Promise<PgBoss> | undefined
  /** The names that have a queue. */
  private readonly names = new Set<string>()
  private hasTrouble = false

  constructor(
    private readonly url: string,
    private readonly kinds: Record<Name, Kind>,
    private readonly clock: Clock = systemClock,
  ) {}

  /**
   * From now on these jobs are done. It never throws: without a database it tries again until there is one, and it comes back
   * after the first try. `main.ts` calls it. `createApp` does not, so no test has it that does not ask for it. `mayBegin` comes
   * before the first question of each try, which waits while it rejects.
   */
  async start(works: Partial<Record<Name, Work>>, mayBegin = () => Promise.resolve()): Promise<void> {
    const jobs = Object.entries(works) as [Name, Work][]
    const first = this.begin(jobs, mayBegin)
    this.beginning = first.then(async (isBegun) => {
      while (!isBegun && !this.end.signal.aborted) {
        await pause(TRIES_AGAIN, null, { signal: this.end.signal }).catch(() => undefined)
        isBegun = this.end.signal.aborted || (await this.begin(jobs, mayBegin))
      }
    })
    await first
  }

  /**
   * Puts a job on the list, in the open transaction of the caller: when that one is undone, there is no job. A job that was
   * put there is done soon after the transaction is kept. It is for the shop of the work that adds it: outside of one this throws.
   */
  async add(name: Name, ids: Ids, tx: Transaction): Promise<void> {
    if (!Object.hasOwn(this.kinds, name)) throw new Error(`No job is named ${name}.`)
    if (!Object.values(ids).every((id) => ID.test(id))) throw new Error(`The job ${name} may hold ids only.`)
    const shop = await idHere()
    const writer = await this.openWriter()
    if (!this.names.has(name)) {
      await writer.createQueue(name)
      this.names.add(name)
    }
    await writer.send(name, { ...ids, shop }, { ...triesOf(this.kinds[name]), group: { id: shop }, db: within(tx) })
  }

  /** Takes no new job, and waits until each that has begun is done. The database closes only after this. */
  async beforeApplicationShutdown(): Promise<void> {
    this.end.abort()
    await this.beginning
    await this.worker?.stop({ timeout: ENDS })
  }

  /** The last requests are answered by now, and nobody writes a job any more. */
  async onApplicationShutdown(): Promise<void> {
    const writer = await this.writer?.catch(() => undefined)
    await writer?.stop()
  }

  private async begin(jobs: [Name, Work][], mayBegin: () => Promise<void>): Promise<boolean> {
    const worker = this.connect({ max: 2, cronMonitorIntervalSeconds: LOOKS_EVERY })
    try {
      await mayBegin()
      await worker.start()
      // A queue is a row and no table, so it is made here. One that is there stays as it is.
      for (const [name] of jobs) {
        await worker.createQueue(name)
        this.names.add(name)
        // What was due while no API ran is done once, now.
        const { every } = this.kinds[name]
        const when = { tz: TIME_ZONE, missed: 'once' } as const
        if (every) await worker.schedule(name, every, null, { ...triesOf(this.kinds[name]), ...when })
      }
      // Now, so that whoever adds a job in a transaction does not wait for a second connection with the first in hand.
      await this.openWriter()
      for (const [name, work] of jobs) {
        const does = { perJobResults: true, includeMetadata: true, ...(this.kinds[name].every ? {} : LINES) } as const
        await worker.work(name, does, (due: JobWithMetadata<Ids | null>[]) =>
          Promise.all(due.map((job) => this.carryOut(name, work, job))),
        )
      }
    } catch (error) {
      // No job is in hand here: it is about the connection, or about the tables of pg-boss.
      this.sayTrouble((error instanceof Error && error.message) || withoutWords(error).code)
      await worker.stop({ graceful: false }).catch(() => undefined)
      return false
    }
    this.worker = worker
    this.sayGoesOn()
    return true
  }

  /** What pg-boss keeps of a job that failed is the code, and the log gets no more than that and the places. */
  private async carryOut(name: Name, work: Work, job: JobWithMetadata<Ids | null>): Promise<JobResult> {
    const { id, data, retryCount, retryLimit, createdOn } = job
    const { every, tries } = this.kinds[name]
    // A list that is busy or off tries less often, and what is tried for a day is still given up after a day.
    const isLate = tries && this.clock.now() - createdOn.getTime() >= (tries.times - 1) * tries.apart * 1_000
    const isLast = isLate || retryCount >= (tries ? tries.times - 1 : retryLimit)
    this.sayGoesOn()
    // `add` writes none like that. Nobody guesses a shop for it, and another try would find none either.
    if (!every && !data?.shop) {
      this.logger.error(`The job ${name} failed: it names no shop`)
      return { id, status: 'deadletter', output: { code: 'NO_SHOP' } }
    }
    try {
      await work(data ?? {}, isLast)
      return { id, status: 'completed' }
    } catch (error) {
      const failures = error instanceof FailedInShops ? error.failures : [{ error }]
      const codes = failures.map(({ error, ...of }: { error: unknown; shop?: string }) => {
        const { code, places } = withoutWords(error)
        this.logger.error(`The job ${name} failed: ${code}${of.shop ? `, in the shop ${of.shop}` : ''}`, places)
        return code
      })
      // `deadletter` ends it for good, whatever tries are left.
      return { id, status: isLast ? 'deadletter' : 'failed', output: { code: codes[0] } }
    }
  }

  private openWriter(): Promise<PgBoss> {
    if (this.writer) return this.writer
    const writer = this.connect({ max: 1, supervise: false, schedule: false, registerInstance: false })
    this.writer = writer.start().catch(async (error: unknown) => {
      this.writer = undefined
      await writer.stop().catch(() => undefined)
      throw error
    })
    return this.writer
  }

  private connect(options: ConstructorOptions): PgBoss {
    // `migrate: false`: only `database:migrate` changes a table.
    const own = { connectionString: this.url, clock: this.clock, migrate: false }
    // pg-boss hands all of it on to `pg`, also what its types do not name.
    const patience = { connectionTimeoutMillis: PATIENCE, query_timeout: PATIENCE }
    const boss = new PgBoss({ ...options, ...own, ...patience })
    // Without the first one, Node would end the API when the database goes away.
    boss.on('error', (error) => this.sayTrouble(withoutWords(error).code))
    boss.on('warning', ({ message }) => this.logger.warn(message))
    return boss
  }

  /** While the database is away, pg-boss says so every two seconds. The log says it once, and once that it is over. */
  private sayTrouble(why: string): void {
    if (!this.hasTrouble)
      this.logger.warn(`The list of work has trouble, and goes on by itself when it is over: ${why}`)
    this.hasTrouble = true
  }

  private sayGoesOn(): void {
    if (this.hasTrouble) this.logger.log('The list of work goes on.')
    this.hasTrouble = false
  }
}

/** With each job, not with its queue: a purchase can make the queue first, and one that is there keeps its settings. */
const triesOf = ({ tries }: Kind) => (tries ? { retryLimit: tries.times - 1 + SPARE, retryDelay: tries.apart } : {})

/** Our open transaction, as pg-boss asks for one: SQL with `$1` and the values beside it. All that comes back is an id. */
const within = (tx: Transaction): Db => ({
  async executeSql(text, values = []) {
    const between = text.split(/\$\d+/)
    const gaps = [...text.matchAll(/\$(\d+)/g)].map(([, at]) => param(values[Number(at) - 1], { codecId: 'pg/text@1' }))
    const statement = tx.raw.sql(Object.assign([...between], { raw: between }), ...gaps)
    return { rows: [...(await tx.query(statement.returnsRow({ id: 'pg/uuid@1' }).build()))] }
  },
})
