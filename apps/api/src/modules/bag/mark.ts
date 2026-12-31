import { createHash } from 'node:crypto'
import type { Money } from '../pricing/money.js'

/** What a buyer saw before they bought. The price is that of one piece. */
export interface Seen {
  lines: { variantId: string; pieces: number; price: Money }[]
  delivery: Money
  total: Money
  returnDays: number
  returnFee: Money
}

const inCoins = ({ amount, currency }: Money) => `${amount} ${currency}`

/**
 * The mark: a fingerprint of all that a buyer agrees to. The purchase sends it back, and is refused when it is another one by
 * then (docs/architecture/bag-and-order.md, part 1). The order of the lines and the language do not count: they change nothing
 * that is bought or paid.
 */
export function markOf({ lines, delivery, total, returnDays, returnFee }: Seen): string {
  const facts = [
    ...lines.map(({ variantId, pieces, price }) => `${variantId} ${pieces} ${inCoins(price)}`).toSorted(),
    `delivery ${inCoins(delivery)}`,
    `total ${inCoins(total)}`,
    `return days ${returnDays}`,
    `return fee ${inCoins(returnFee)}`,
  ]
  return createHash('sha256').update(facts.join('\n')).digest('hex')
}
