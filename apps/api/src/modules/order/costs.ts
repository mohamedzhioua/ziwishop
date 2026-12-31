import type { OrderCosts, OrderReturnRule } from './staff-answers.js'

type Lines = { pieces: number; price: number; discount: number }[]

/** What the pieces of an order cost together, less their discounts. */
export const costOf = (lines: Lines) =>
  lines.reduce((sum, { pieces, price, discount }) => sum + pieces * price - discount, 0)

/** All costs of an order, from its own copy. Staff and the buyer read the same. */
export function costsOf(order: { lines: Lines; delivery: number; currency: string }): OrderCosts {
  const { lines, delivery, currency } = order
  const pieces = costOf(lines)
  return {
    pieces: { amount: pieces, currency },
    delivery: { amount: delivery, currency },
    total: { amount: pieces + delivery, currency },
  }
}

/** What the buyer was told about a return. Null: nothing, because nobody had said it yet. A rule has at least 1 day. */
export const returnRuleOf = (order: {
  returnDays: number
  returnFee: number
  currency: string
}): OrderReturnRule | null =>
  order.returnDays === 0 ? null : { days: order.returnDays, fee: { amount: order.returnFee, currency: order.currency } }
