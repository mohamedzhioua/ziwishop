import { shopFollowedOrderOne, type FollowedOrder, type ProblemDetails } from '@ziwishop/api-client'

import type { Here } from '@/i18n/here'

import { connection, inTurn } from './bag'
import { MOST, wrongIn, type Wrong } from './checkout'

/** What somebody types to see an order, in the order of the page. Each has the name that the API gives it. */
export const FOLLOW_FIELDS = ['number', 'email'] as const
export type FollowField = (typeof FOLLOW_FIELDS)[number]

/** The most signs that the API takes in each (`shop-followed-order.controller.ts`), for the sentence that says so. */
export const MOST_TO_FOLLOW: Record<FollowField, number> = { number: 100, email: MOST.email }

/** Why no order is shown. */
export type NotShown =
  /** No order has both. Nobody is told which of the two is wrong. */
  | { is: 'wrongPair' }
  /** This number can be tried again from this moment on, a whole minute. */
  | { is: 'tooManyTries'; from: number }
  | { is: 'noAnswer' }
  /** The shop answers, and the API behind it does not. */
  | { is: 'away' }

export type Followed =
  { is: 'order'; order: FollowedOrder } | { is: 'wrong'; fields: Partial<Record<FollowField, Wrong>> } | NotShown

const client = connection(10_000)
const MINUTE = 60_000

/**
 * Asks for one order, from the browser: its cookie is what lets the one that bought it in, also while a number has to wait. Both
 * values go in the body, and nothing keeps them or the answer.
 */
export const followOrder = ({ shop }: Here, typed: Record<FollowField, string>): Promise<Followed> =>
  inTurn(async () => {
    const { data, error, response } = await shopFollowedOrderOne({ client, path: { shop }, body: typed })
    if (data) return { is: 'order', order: data }
    if (!response) return { is: 'noAnswer' }
    const { status, type, until } = (error ?? {}) as Partial<ProblemDetails>
    // Rounded up: at the minute that the page names, the next try counts.
    if (type === '/problems/too-many-tries' && until)
      return { is: 'tooManyTries', from: Math.ceil(Date.parse(until) / MINUTE) * MINUTE }
    if (status === 404) return { is: 'wrongPair' }
    const fields = wrongIn(error, FOLLOW_FIELDS)
    return Object.keys(fields).length > 0 ? { is: 'wrong', fields } : { is: 'away' }
  })
