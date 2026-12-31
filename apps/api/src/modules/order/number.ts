import { randomInt } from 'node:crypto'

/** Digits and capital letters, without vowels, and only one of those that look alike: no 0, 1, B, G, L, S or Z. */
const SIGNS = '23456789CDFHJKMNPQRTVWX'

const inTwoHalves = (signs: string) => `${signs.slice(0, 4)}-${signs.slice(4)}`

/** A number for a new order, such as `K7MP-3XQ9`. Chance makes it, so nobody reads from it how much we sell. */
export function newNumber(): string {
  return inTwoHalves(Array.from({ length: 8 }, () => SIGNS[randomInt(SIGNS.length)]!).join(''))
}

/**
 * A number as somebody types it, such as `k7mp 3xq9`, in the form in which it is kept. One that is copied from an Arabic text
 * brings signs that nobody sees (`\p{Cf}`), and some phones that are set to Arabic give only the digits from ٠ to ٩. What is no
 * number becomes one that no order has.
 */
export const cleanNumber = (typed: string) =>
  inTwoHalves(
    typed
      .toUpperCase()
      .replaceAll(/[\s\p{Pd}\p{Cf}]/gu, '')
      .replaceAll(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x660)),
  )
