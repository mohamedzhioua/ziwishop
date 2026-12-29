import { wholeNumberFrom } from '../../check-values.js'

/** No shop has so many of one size. Two such numbers added up still fit into their column. */
export const MOST_PIECES = 1_000_000

/** A number of pieces that staff type, with the smallest one that makes sense. */
export const pieces = (smallest: number) => wholeNumberFrom(smallest, MOST_PIECES)
