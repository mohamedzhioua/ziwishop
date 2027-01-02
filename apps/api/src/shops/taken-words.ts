import { COUNTRIES } from '../countries.js'

/**
 * The words that no shop may have as its address: they stand first in another address of the program. The API has `api`, the shop
 * front its folders in `public/`, and each country did before there were many shops, so `/tn/ar` must stay "not found". What
 * Next.js keeps for itself begins with `_`, and a file has a dot: the address of a shop has neither. A test compares this list
 * with the folders of the shop front.
 */
export const TAKEN_WORDS: readonly string[] = ['api', 'icons', 'sample', ...Object.keys(COUNTRIES)]
