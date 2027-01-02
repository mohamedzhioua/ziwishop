import { AsyncLocalStorage } from 'node:async_hooks'
import { Client, Pool, type PoolClient } from 'pg'

// This file alone says to PostgreSQL for which shop a question is (docs/adr/0037). A test looks for that.

/** A shop: each of its rows carries the id, and each of its addresses, cookies and folders the address. Neither ever changes. */
export interface Shop {
  address: string
  /** The function throws why nobody knows it now: work that asks the database nothing goes on without. */
  id: string | (() => Promise<never>)
}

/** The shop that the work of this moment is for. */
const shopNow = new AsyncLocalStorage<Shop>()

const idOf = async ({ id }: Shop) => (typeof id === 'string' ? id : await id())

/** The shop that the work of this moment is for. Whoever keeps or finds something outside the database by it needs one. */
export function shopHere(): Shop {
  const shop = shopNow.getStore()
  if (!shop) throw new Error('This work is for no shop.')
  return shop
}
/** The same by its address. None: then PostgreSQL itself refuses what somebody writes. */
export const addressHere = () => shopNow.getStore()?.address
export const idHere = async () => await idOf(shopHere())

/**
 * Does `work` for this shop. All that it asks the database, also deep inside, is asked for this shop alone. Outside of it a
 * question finds nothing, and PostgreSQL refuses a write. Work for one shop never does something for another one on its way.
 */
export async function inShop<Result>(shop: Shop, work: () => PromiseLike<Result> | Result): Promise<Result> {
  const now = shopNow.getStore()
  if (now && now.address !== shop.address)
    throw new Error('This work is for one shop, and now it asked for another one.')
  // Awaited in here: a question of Prisma is only asked when somebody waits for it.
  return await shopNow.run(shop, async () => await work())
}

/**
 * For what is asked for piece by piece after its work has ended, such as the parts of a file that a browser reads: each piece is
 * still for the shop in which this was called. Without it, each is asked for by whoever takes it, and that one has no shop.
 */
export function keepShop<Part>(parts: AsyncGenerator<Part>): AsyncIterable<Part> {
  const here = AsyncLocalStorage.snapshot()
  const kept = { next: () => here(() => parts.next()), return: () => here(() => parts.return(undefined)) }
  return { [Symbol.asyncIterator]: () => kept }
}

/** The API must not work with this database: one shop could see another one. Its message is a sentence for whoever started it. */
export class UnsafeDatabase extends Error {}

/** Whether the rule holds for whoever asks. `shop` is the one table without a rule. */
const ASK_WHO_I_AM = `SELECT session_user AS name, count(*)::int AS tables,
    (SELECT bool_or(rolsuper OR rolbypassrls) FROM pg_roles WHERE pg_has_role(session_user, oid, 'MEMBER')) AS "mayPass",
    bool_or(pg_has_role(session_user, relowner, 'MEMBER')) AS "ownsTables",
    string_agg(relname, ', ' ORDER BY relname) FILTER (WHERE relname <> 'shop' AND NOT row_security_active(oid)) AS open
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p')`
interface WhoIAm {
  name: string
  tables: number
  mayPass: boolean
  ownsTables: boolean | null
  open: string | null
}

/**
 * Looks once whether PostgreSQL keeps the shops apart for this user. Every pool of one `Database` has the same, and no question
 * goes out before the answer was good. Without an answer, or while there is no table yet, the next connection asks again.
 */
export function onceSafe(): (client: PoolClient) => Promise<void> {
  let asked: Promise<void> | undefined
  const ask = async (client: PoolClient) => {
    const { name, tables, mayPass, ownsTables, open } = (await client.query<WhoIAm>(ASK_WHO_I_AM)).rows[0]!
    const why = mayPass
      ? `its user ${name} may pass over the rule that keeps the shops apart: DATABASE_URL has to name another one, such as ziwi_app`
      : ownsTables
        ? `its user ${name} owns tables and could take their rule away: DATABASE_URL has to name another one, such as ziwi_app`
        : open && `no rule keeps the shops apart in ${open}: run database:migrate`
    if (why) throw new UnsafeDatabase(`The API does not work with this database, because ${why}.`)
    if (tables === 0) asked = undefined
  }
  return (client) =>
    (asked ??= ask(client).catch((error: unknown) => {
      asked = undefined
      throw error
    }))
}

const SET = "SELECT set_config('app.shop', $1, false)"

/**
 * Whoever gets a connection gets it with their shop, or with none, and it goes back without one. Both are sent ahead
 * (`pipeline`) and nobody waits for them: PostgreSQL does one statement after the other. It does the next one also when the
 * one before failed, and by then the connection could still have the shop of somebody else. So when one of the two fails, the
 * connection is cut, and no answer that came over it is handed on.
 */
export class ShopPool extends Pool {
  constructor(
    connectionString: string,
    connectionTimeoutMillis: number,
    private readonly isSafe: (client: PoolClient) => Promise<void>,
    /** So many connections at the most. */
    max = 10,
  ) {
    super({ connectionString, max, connectionTimeoutMillis, idleTimeoutMillis: 30_000, pipeline: true })
    // A connection was lost or cut. Whoever asks over it hears of that, and the pool throws it away. Without these two Node would
    // end the whole API: the first is for one that somebody has, the second for one that lies in the pool.
    this.on('connect', (client) => client.on('error', () => undefined))
    this.on('error', () => undefined)
  }

  override connect(): Promise<PoolClient>
  override connect(callback: (error: Error | undefined, client?: PoolClient, done?: () => void) => void): void
  override connect(callback?: unknown): Promise<PoolClient> | void {
    // Prisma asks with a promise. `pool.query()` of pg asks with a callback, and would get a connection without a shop.
    if (callback) throw new Error('Ask this pool for a connection with a promise.')
    return this.handOut()
  }

  private async handOut(): Promise<PoolClient> {
    const now = shopNow.getStore()
    const shop = now ? await idOf(now) : ''
    const client = await super.connect()
    const giveBack = client.release.bind(client)
    try {
      await this.isSafe(client)
    } catch (error) {
      giveBack(true)
      throw error
    }
    const send: PoolClient['query'] = Client.prototype.query.bind(client)
    const setShop = (id: string) => {
      const isSet = send(SET, [id])
      isSet.catch(() => cut(client))
      return isSet
    }
    const isSet = setShop(shop)
    client.query = (async (...asked: [string]) => {
      const [answer] = await Promise.all([send(...asked), isSet])
      return answer
    }) as PoolClient['query']
    client.release = (broken) => {
      client.query = send
      // pg itself would wait for the answer that is still to come, and whoever waits for this place would wait with it.
      if (broken) cut(client)
      else void setShop('')
      giveBack(broken)
    }
    return client
  }
}

/** Ends a connection at once, in the middle of whatever it does. pg has no word for that, and does the same when its time is over. */
function cut(client: PoolClient): void {
  const { connection } = client as unknown as { connection: { stream: { destroy(): void } } }
  connection.stream.destroy()
}
