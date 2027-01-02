import { setTimeout as wait } from 'node:timers/promises'
import { Injectable, ServiceUnavailableException, type OnApplicationShutdown } from '@nestjs/common'
import { SqlConnectionError, SqlQueryError } from '@prisma/orm-family-sql/errors'
import postgres, { isStructuredError, param } from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import { BeingSaved, NoShop, Refusal } from '../problem-details.js'
import type { Contract } from './contract.js'
import contractJson from './contract.json' with { type: 'json' }
import { Places } from './places.js'
import { addressHere, idHere, onceSafe, ShopPool, type Shop } from './shop-pool.js'

const PATIENCE = 5_000

/** How long a save may keep others waiting, in milliseconds. */
interface Limits {
  /** So long it waits for somebody else who is saving the same thing. */
  waits: number
  /** So long all of it may take, from its beginning. */
  takes: number
  /** Its own work can take most of that time. Then `waits` counts for each lock by itself, and for nothing else. */
  isLong?: boolean
}
/** The admin gives a save up after five seconds. By then it has to know that nothing was saved. */
const A_FORM: Limits = { waits: 4_000, takes: 4_500 }
/**
 * For the list of work. Nobody waits for it, but somebody can wait for what it holds, and a form does so for 4 seconds. So it
 * lets go long before that, and does the rest the next time.
 */
export const IN_THE_BACKGROUND: Limits = { waits: 1_000, takes: 4_500 }

/**
 * So many connections for saves, at the most. One shop has half of them: more saves of it wait in front, and another shop that
 * saves still finds one.
 */
const FOR_SAVES = 20
const SAVES_OF_ONE_SHOP = FOR_SAVES / 2

/** So long somebody may hold a row while they do something outside the database. */
const HOLDS = 5 * 60_000

const connectTo = (pool: ShopPool) => postgres({ contract: contractFromJson<Contract>(contractJson), pg: pool })

type Client = ReturnType<typeof connectTo>
/** What `client.transaction()` hands out. Who gets one sends every query through it. */
export type Transaction = Parameters<Parameters<Client['transaction']>[0]>[0]

/** Why PostgreSQL refuses one of two that meet: a double, something it read has changed, or both wait for each other. */
const COLLISIONS = ['23505', '40001', '40P01']
/** What it says when `lock_timeout` is over, and when `statement_timeout` is. */
const WAITED_FOR_A_LOCK = ['55P03', '57014']
/** And the pool, when all its connections were taken for so long. It has no code for it. */
const WAITED_FOR_A_CONNECTION = 'timeout exceeded when trying to connect'

function isRefusedWith(error: unknown, codes: string[]): boolean {
  if (SqlQueryError.is(error)) return codes.includes(error.sqlState ?? '')
  // When a transaction is refused only at its end, Prisma puts that error inside one of its own.
  return error instanceof Error && isRefusedWith(error.cause, codes)
}

const hasWaited = (error: unknown) =>
  isRefusedWith(error, WAITED_FOR_A_LOCK) || (SqlConnectionError.is(error) && error.message === WAITED_FOR_A_CONNECTION)

/** All of its time is over, for PostgreSQL (`transaction_timeout`) or for Prisma. No commit had begun, so nothing is kept. */
const isOverItsTime = (error: unknown): boolean =>
  isRefusedWith(error, ['25P04']) ||
  (isStructuredError(error) && error.code === 'RUNTIME.TRANSACTION_TIMEOUT') ||
  (error instanceof Error && isOverItsTime(error.cause))

/**
 * Rejects with `BeingSaved` when `start` has not called `begins` after so long: the pool counts only from when it was asked, and who
 * stood in line before that has less time left. What begins later does nothing.
 */
async function beganWithin<Result>(
  patience: number,
  start: (begins: () => void) => PromiseLike<Result>,
): Promise<Result> {
  let isLate = false
  let timer: NodeJS.Timeout | undefined
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      isLate = true
      reject(new BeingSaved())
    }, patience)
  })
  const begins = () => {
    clearTimeout(timer)
    if (isLate) throw new BeingSaved()
  }
  return await Promise.race([start(begins), tooLate]).finally(() => clearTimeout(timer))
}

/** Settings of PostgreSQL in milliseconds. They hold until the transaction ends. */
async function setLimits(tx: Transaction, limits: Record<string, number>) {
  const all = param(JSON.stringify(limits), { codecId: 'pg/text@1' })
  const set = tx.raw.sql`SELECT set_config(key, value, true) AS now FROM json_each_text(CAST(${all} AS json))`
  await tx.query(set.returnsRow({ now: 'pg/text@1' }).build())
}

/**
 * Until `tx` ends nobody else in this shop gets past the same word. Reading goes on. Another shop has a lock of its own: one on a
 * table, or on all that stands in it, would let it wait for this one.
 */
export async function lockInShop(word: 'categories' | 'collections' | 'sizes', tx: Transaction): Promise<void> {
  const key = param(`${word} of ${await idHere()}`, { codecId: 'pg/text@1' })
  const lock = tx.raw.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))::text AS taken`
  await tx.query(lock.returnsRow({ taken: 'pg/text@1' }).build())
}

/** What the table takes as the address of a shop. Anything else is asked of nobody. */
const SHOP_ADDRESS = /^[a-z0-9-]{1,30}$/

/** The one way to the database. It connects at the first query, so the API starts without a database. */
@Injectable()
export class Database implements OnApplicationShutdown {
  /** For every question. A save never takes one of its connections, so the shop gets its answer, however many saves wait. */
  readonly client: Client
  private readonly saves: Client
  /** Whoever finds all connections of one taken waits so long for one, and an address that swallows all gets no longer. */
  private readonly pools: { questions: ShopPool; saves: ShopPool }
  private readonly places = new Places(SAVES_OF_ONE_SHOP)
  /** By their addresses. Only one that is there is kept, so nobody fills the memory with names that they made up. */
  private readonly shops = new Map<string, Shop>()

  constructor(url: string) {
    const isSafe = onceSafe()
    this.pools = {
      questions: new ShopPool(url, PATIENCE, isSafe),
      saves: new ShopPool(url, A_FORM.waits, isSafe, FOR_SAVES),
    }
    this.client = connectTo(this.pools.questions)
    this.saves = connectTo(this.pools.saves)
  }

  /**
   * Asks the database for nothing but an answer. Rejects when none comes within five seconds, and with `UnsafeDatabase` when it
   * is one that the API must not work with.
   */
  async ping(): Promise<void> {
    await this.pastPrisma('SELECT 1')
  }

  /** The shop at this address, or `NoShop`. It never changes, so each is asked for once. */
  async shopAt(address: string): Promise<Shop> {
    const known = this.shops.get(address)
    if (known) return known
    if (!SHOP_ADDRESS.test(address)) throw new NoShop()
    const shop = await this.shopWhere('address', address)
    this.shops.set(address, shop)
    return shop
  }

  /** The shop with this id, or `NoShop`. Each is asked for once too. */
  async shopWith(id: string): Promise<Shop> {
    for (const known of this.shops.values()) if (known.id === id) return known
    const shop = await this.shopWhere('id', id)
    this.shops.set(shop.address, shop)
    return shop
  }

  /** All of them, the oldest first. */
  async allShops(): Promise<Shop[]> {
    return await this.pastPrisma<Shop>('SELECT id, address FROM shop ORDER BY id')
  }

  private async shopWhere(column: 'id' | 'address', value: string): Promise<Shop> {
    const [shop] = await this.pastPrisma<Shop>(`SELECT id, address FROM shop WHERE ${column} = $1`, [value])
    if (!shop) throw new NoShop()
    return shop
  }

  /**
   * For what comes before every other question, such as which shop it is for. Prisma puts the error of a connection inside one of
   * its own. Rejects when no answer comes within five seconds: whoever asks for a shop may need nothing else of the database.
   */
  private async pastPrisma<Row extends object>(question: string, values: string[] = []): Promise<Row[]> {
    const ask = async () => {
      const connection = await this.pools.questions.connect()
      try {
        return (await connection.query<Row>(question, values)).rows
      } finally {
        connection.release()
      }
    }
    // A database that took the connection and then hangs never says no. Prisma's own `signal` does not end that wait.
    const tooLate = wait(PATIENCE, null, { ref: false }).then(() => {
      throw new Error('no answer in time')
    })
    return await Promise.race([ask(), tooLate])
  }

  /**
   * One save, in one transaction. When it meets another one and PostgreSQL refuses it, nothing of it is kept. All of
   * `work` is then done again and sees what the other save wrote. After the third time `field`, the whole thing, has
   * changed (decision 0029). So `work` does nothing but ask the database: only that is undone.
   *
   * What has one version as a whole needs no more than the usual level: raising it takes the row, and another save of it
   * waits. A rule about a whole list, such as the sizes, takes the lock of its shop for that list first (`lockInShop`).
   * `Serializable` is not for that: PostgreSQL compares such saves of all shops with each other, and refuses right ones.
   *
   * While it waits for somebody else it holds a connection, and what it has taken so far. So it waits a short time only,
   * and is then given up and not done again: whoever sent it decides that. `waits` is for one statement, less what went by
   * before it began. One that waits in several statements, as a delivery does at each size, ends with `takes`. For a connection
   * all wait equally long, in the line of their shop and in that of the pool together.
   */
  async save<Result>(
    field: string,
    work: (tx: Transaction) => Promise<Result>,
    isolationLevel: 'ReadCommitted' | 'Serializable' = 'ReadCommitted',
    limits: Limits = A_FORM,
  ): Promise<Result> {
    const from = performance.now()
    const giveBack = await this.places.take(addressHere() ?? '', A_FORM.waits)
    if (!giveBack) throw new BeingSaved()
    try {
      return await this.saveSince(from, field, work, isolationLevel, limits)
    } finally {
      giveBack()
    }
  }

  private async saveSince<Result>(
    from: number,
    field: string,
    work: (tx: Transaction) => Promise<Result>,
    isolationLevel: 'ReadCommitted' | 'Serializable',
    { waits, takes, isLong = false }: Limits,
  ): Promise<Result> {
    // Never 0: for PostgreSQL that is no limit at all.
    const leftOf = (limit: number) => Math.max(1, Math.ceil(from + limit - performance.now()))
    for (let times = 0; times < 3; times += 1) {
      try {
        const limited = async (tx: Transaction, begins: () => void) => {
          begins()
          await setLimits(tx, {
            // In a queue one row takes two locks, and `lock_timeout` counts each by itself. So a form has the other one.
            ...(isLong ? { lock_timeout: waits } : { statement_timeout: leftOf(waits) }),
            // Prisma counts from here, and lets go. This counts from the beginning, and ends what PostgreSQL still does.
            transaction_timeout: leftOf(takes) + 200,
          })
          return await work(tx)
        }
        return await beganWithin(times === 0 ? leftOf(A_FORM.waits) : A_FORM.waits, (begins) =>
          this.saves.transaction((tx) => limited(tx, begins), { isolationLevel, timeout: leftOf(takes) }),
        )
      } catch (error) {
        // A form has little work of its own. When its time is over, it has waited.
        if (hasWaited(error) || (!isLong && isOverItsTime(error))) throw new BeingSaved()
        if (isOverItsTime(error)) throw new ServiceUnavailableException('It took too long.')
        if (!isRefusedWith(error, COLLISIONS)) throw error
      }
    }
    throw new Refusal([{ field, code: 'changed' }])
  }

  /**
   * For work outside the database that only one may do at a time, such as sending an e-mail. `take` takes a row and says what is
   * so, and whoever comes for the same row waits until `work` is done. It holds one connection of the questions for so long, so
   * only the list of work may do this, for two jobs of a kind at once. `work` writes with `save()`: then what it wrote is kept
   * at once.
   */
  async holding<Found>(
    take: (tx: Transaction) => Promise<Found>,
    work: (found: Found) => Promise<void>,
  ): Promise<void> {
    await this.client.transaction(
      async (tx) => {
        await setLimits(tx, { lock_timeout: HOLDS })
        await work(await take(tx))
      },
      { timeout: HOLDS },
    )
  }

  // Not `onModuleDestroy`: that one runs while the last requests are still being answered.
  async onApplicationShutdown(): Promise<void> {
    await Promise.all([this.client.close(), this.saves.close()])
    // Prisma leaves a pool alone that it did not make.
    await Promise.all([this.pools.questions.end(), this.pools.saves.end()])
  }
}
