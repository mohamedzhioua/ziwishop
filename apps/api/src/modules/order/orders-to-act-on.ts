import { z } from 'zod'
import { code, missingOr } from '../../check-values.js'
import { MOST_ORDERS } from './one-by-one.js'

/** The body of an act: the ids of the orders, one or many. PostgreSQL answers with small letters, and an id is found by them. */
export const ordersToActOn = z.object({
  orders: z
    .array(z.uuid(missingOr('not-valid')).toLowerCase(), missingOr('not-valid'))
    .min(1, code('missing'))
    .max(MOST_ORDERS, code('too-long')),
})
