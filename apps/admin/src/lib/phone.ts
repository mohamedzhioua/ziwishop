import type { Country } from '@ziwishop/api-client'
import { withPlainDigits } from './price'

/**
 * How a number is written in each country we sell to: the code of the country, the nought that only callers within it dial, and the
 * digits after that. From the numbering plans, as libphonenumber's PhoneNumberMetadata.xml gives them (read on 2026-12-31).
 */
const plans: Record<Country, { code: string; nought: string; rest: string }> = {
  tn: { code: '216', nought: '', rest: String.raw`\d{8}` },
  fr: { code: '33', nought: '0', rest: String.raw`[1-9]\d{8}` },
  gb: { code: '44', nought: '0', rest: String.raw`[1-9]\d{8,9}` },
}

/**
 * What a phone calls when somebody presses a number. A buyer typed it, and nobody has checked it. It always has its country, or a
 * phone in another one would call a stranger: that of the code in front, and without a code that of the order. A text that has
 * neither form has no address, and stays a text.
 */
export function callAddress(typed: string, country: Country): string | undefined {
  const digits = withPlainDigits(typed).replaceAll(/[ ().-]/g, '')
  const own = plans[country]
  const national = new RegExp(`^${own.nought}(${own.rest})$`).exec(digits)
  if (national) return `tel:+${own.code}${national[1]}`

  for (const { code, nought, rest } of Object.values(plans)) {
    // Some type the code without its plus. No number of these countries that is typed without a code can be read as one with it.
    const whole = new RegExp(String.raw`^(?:\+|00)?${code}(?:${nought})?(${rest})$`).exec(digits)
    if (whole) return `tel:+${code}${whole[1]}`
  }
  return undefined
}
