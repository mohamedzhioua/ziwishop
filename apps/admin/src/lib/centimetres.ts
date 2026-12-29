import type { createFormatter } from 'use-intl/core'
import { withPlainDigits } from './price'

// The only place that turns whole millimetres into centimetres, and centimetres into whole millimetres.

/** A measure in the field where it can be changed: the number alone. 525 is 52.5, and 1040 is 104. */
export const typedCentimetres = (format: ReturnType<typeof createFormatter>, millimetres: number): string =>
  format.number(millimetres / 10, { useGrouping: false, numberingSystem: 'latn' })

/**
 * What somebody typed as centimetres: digits, then a comma or a point and one digit. Null: nothing stands there. Any other
 * text is 0. That is no measure of a garment, so the API refuses it, and it is never kept as an empty cell. The digits are
 * put side by side, never multiplied, so nothing is rounded.
 */
export function millimetresFrom(typed: string): number | null {
  const plain = withPlainDigits(typed.trim())
  if (plain === '') return null
  const [, whole, tenth = '0'] = /^(\d+)(?:[.,](\d))?$/.exec(plain) ?? []
  return whole ? Number(whole + tenth) : 0
}
