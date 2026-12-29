import { withPlainDigits } from './price'

/** The whole number that somebody typed, without a sign. Null for any other text: "1.78" is no height in centimetres. */
export function wholeNumberFrom(typed: string): number | null {
  const digits = withPlainDigits(typed.trim())
  return /^\d{1,9}$/.test(digits) ? Number(digits) : null
}
