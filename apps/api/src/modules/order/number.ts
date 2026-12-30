import { randomInt } from 'node:crypto'

/** Digits and capital letters, without vowels, and only one of those that look alike: no 0, 1, B, G, L, S or Z. */
const SIGNS = '23456789CDFHJKMNPQRTVWX'

/** A number for a new order, such as `K7MP-3XQ9`. Chance makes it, so nobody reads from it how much we sell. */
export function newNumber(): string {
  const signs = Array.from({ length: 8 }, () => SIGNS[randomInt(SIGNS.length)]!).join('')
  return `${signs.slice(0, 4)}-${signs.slice(4)}`
}
