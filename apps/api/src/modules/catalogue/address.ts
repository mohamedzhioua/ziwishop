/**
 * The address of a colour, from the names of the product and the colour: lower case, accents taken off, the letters and
 * digits of every alphabet kept, each run of other signs one "-" (decision 0023).
 *
 * With a number at its end it stays under 100 letters: Fastify refuses a longer one. The shop front keeps a page in a file
 * with this name, and Linux takes 255 bytes: enough for Arabic with two bytes a letter, not for Chinese with three.
 */
export function addressFrom(product: string, colour: string): string {
  return [part(product, 60), part(colour, 30)].filter((name) => name !== '').join('-')
}

function part(name: string, longest: number): string {
  const words = name
    .toLowerCase()
    .normalize('NFD')
    // The accents of Latin, Greek and Cyrillic letters. The marks of Arabic lie elsewhere and belong to the word.
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  const letters = [...words]
  if (letters.length <= longest) return words
  // Cut between two words. The first word alone may be too long: then inside it.
  const whole = letters.slice(0, longest + 1).join('')
  return whole.includes('-') ? whole.slice(0, whole.lastIndexOf('-')) : letters.slice(0, longest).join('')
}
