import type { Database, Transaction } from '../../database/database.js'
import { BeingSaved, Refusal } from '../../problem-details.js'
import type { OrdersActedOn, WhyNot } from './staff-answers.js'

/** The most orders that one press can act on: those of the largest page. */
export const MOST_ORDERS = 100

/** The admin waits five seconds for an answer. By then it has to hear what was done. */
const ALL_WITHIN = 4_000
/** So long one of many waits for whoever changes the same order. The others have to get their turn. */
const ONE_WAITS = 1_000

/**
 * Does one thing to each of these orders, each in a save of its own, one after the other: what is refused for one holds up no
 * other. `work` says why it cannot be done to this one, or null when it is done, and changes nothing when it says why.
 *
 * One transaction for all would hold the stock lines of the first order while it takes those of the next. Two of them could
 * then wait for each other (docs/architecture/order-and-stock.md, part 7).
 */
export async function oneByOne(
  database: Database,
  ids: string[],
  work: (id: string, tx: Transaction) => Promise<WhyNot | null>,
): Promise<OrdersActedOn> {
  const until = performance.now() + ALL_WITHIN
  const result: OrdersActedOn = { done: [], refused: [] }
  const all = new Set(ids)
  for (const id of all) {
    const left = until - performance.now()
    const waits = all.size === 1 ? left : Math.min(left, ONE_WAITS)
    const why = left > 0 ? await tried(database, waits, (tx) => work(id, tx)) : 'being-saved'
    if (why === null) result.done.push(id)
    else result.refused.push({ id, why })
  }
  return result
}

async function tried(database: Database, waits: number, work: (tx: Transaction) => Promise<WhyNot | null>) {
  try {
    return await database.save('', work, 'ReadCommitted', { waits, takes: waits })
  } catch (error) {
    // It waited too long, or met others three times. Nothing of it was kept, so it can be sent again.
    if (error instanceof BeingSaved || error instanceof Refusal) return 'being-saved'
    throw error
  }
}
