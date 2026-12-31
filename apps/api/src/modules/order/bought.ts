import type { Transaction } from '../../database/database.js'

/**
 * What an order adds to the numbers of a customer and of Home, as a question to the database about a row of `"order"`. It
 * counts as bought while it is not cancelled, paid or not: cash comes weeks later. `costOf` works out the same for one
 * order, and a test compares the two.
 */
export const BOUGHT = (sql: Transaction['raw']['sql']) => ({
  isBought: sql`cancelled_at IS NULL`.returns('pg/bool@1'),
  total:
    sql`(delivery + (SELECT sum(pieces::bigint * price - discount) FROM order_line WHERE order_id = "order".id))`.returns(
      'pg/int8number@1',
    ),
})
