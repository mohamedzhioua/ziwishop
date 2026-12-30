/**
 * The address of a colour, from the names of the product and the colour: lower case, accents taken off, the letters and
 * digits of every alphabet kept, each run of other signs one "-" (decision 0023).
 *
 * With a number at its end its `length` stays under 100: Fastify refuses a longer one, and counts as `length` does. A rare
 * letter, such as a bold one from social media, counts as two. The shop front keeps a page in a file with this name, and
 * Linux takes 255 bytes: enough for Arabic with two bytes a letter, not for Chinese with three.
 */
export function addressFrom(product: string, colour: string): string {
  return joined([part(product, 60), part(colour, 30)])
}

/** The address of a category, from its name and those above it, the first one first: "women-dresses". At most three. */
export function categoryAddressFrom(names: string[]): string {
  return joined(names.map((name) => part(name, 30)))
}

/** The address of a collection, from its name: "summer-linen". */
export function collectionAddressFrom(name: string): string {
  return part(name, 60)
}

/** The address itself, or with "-2", "-3" at its end when it is taken. */
export async function freeAddress(
  address: string,
  isTaken: (address: string) => boolean | Promise<boolean>,
): Promise<string> {
  if (address === '') throw new Error('a name needs a letter or a digit: the address is made from it')
  let free = address
  for (let number = 2; await isTaken(free); number += 1) free = `${address}-${number}`
  return free
}

const joined = (parts: string[]) => parts.filter((name) => name !== '').join('-')

function part(name: string, longest: number): string {
  const words = name
    .toLowerCase()
    .normalize('NFD')
    // The accents of Latin, Greek and Cyrillic letters. The marks of Arabic lie elsewhere and belong to the word.
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  if (words.length <= longest) return words
  // Cut between two words. The first word alone may be too long: then inside it, but never through a letter that counts as two.
  const end = words.slice(0, longest + 1).lastIndexOf('-')
  return end > 0 ? words.slice(0, end) : words.slice(0, longest).replace(/[\ud800-\udbff]$/, '')
}
