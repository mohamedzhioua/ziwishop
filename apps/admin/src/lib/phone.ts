import { withPlainDigits } from './price'

/**
 * What a phone calls when somebody presses a number. A buyer typed it, and nobody has checked it: a text that is not clearly one
 * number has none, because a phone would then call somebody else.
 */
export function callAddress(typed: string): string | undefined {
  const digits = withPlainDigits(typed)
    // "+44 (0)20": the nought is only for callers within the country.
    .replace(/(\+\d+ ?)\(0\)/, '$1')
    .replaceAll(/[ ().-]/g, '')
  // No number in the world has more than 15 digits, and none that we call less than 5.
  return /^\+?\d{5,15}$/.test(digits) ? `tel:${digits}` : undefined
}
