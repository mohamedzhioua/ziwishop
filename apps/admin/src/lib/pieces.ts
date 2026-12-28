import type { createFormatter } from 'use-intl/core'
import { withPlainDigits } from './price'

type Format = ReturnType<typeof createFormatter>

/** A number of pieces to read. All three languages show the digits 0 to 9 (docs/conventions/languages.md). */
export const piecesText = (format: Format, pieces: number) => format.number(pieces, { numberingSystem: 'latn' })

/** The same for a change: always with its sign, + or -. */
export const changeText = (format: Format, change: number) =>
  format.number(change, { signDisplay: 'always', numberingSystem: 'latn' })

/**
 * The number of pieces that somebody typed. Not a number for any other text, also for "1.000": that is one to some and a
 * thousand to others. The API then says that it is no whole number.
 */
export function piecesFrom(typed: string): number {
  const digits = withPlainDigits(typed.trim())
  return /^-?\d+$/.test(digits) ? Number(digits) : NaN
}
