import { readdirSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'
import { COUNTRIES } from '../src/countries.js'
import { TAKEN_WORDS } from '../src/shops/taken-words.js'

const front = path.resolve(import.meta.dirname, '../../storefront')
/** What the table of the shops takes as an address (`contract.prisma`). */
const SHOP_ADDRESS = /^[a-z0-9-]{1,30}$/

/** The words that stand first in an address of the shop front without being a shop: its files and folders at the top. */
const atTheTop = () =>
  ['public', 'src/app'].flatMap((folder) =>
    readdirSync(path.join(front, folder), { withFileTypes: true })
      // A folder in brackets is a part that changes, and one with `_` or a dot is no address of a shop.
      .map(({ name }) => name)
      .filter((name) => SHOP_ADDRESS.test(name)),
  )

it('no shop can have a word that stands first in another address', () => {
  expect(atTheTop()).toEqual(['icons', 'sample'])
  expect(TAKEN_WORDS.toSorted()).toEqual(['api', ...atTheTop(), ...Object.keys(COUNTRIES)].toSorted())
  // One that no shop could have anyway would only look like a rule.
  for (const word of TAKEN_WORDS) expect(word).toMatch(SHOP_ADDRESS)
})
