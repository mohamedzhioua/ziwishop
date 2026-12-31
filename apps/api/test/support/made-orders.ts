import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import { COUNTRIES, type Country } from '../../src/countries.js'
import { BUYER } from './purchase.js'

/** An order as a test wants it. What is left out is that of a plain one: Tunisia, now, nobody has called or paid. */
export interface Made {
  country?: Country
  /** Another one than that of the country, as if that one had changed since. */
  currency?: string
  at?: Date
  email?: string
  name?: string
  phone?: string | null
  /** The pieces and the price of one of them, for each line. */
  lines?: [pieces: number, price: number, discount?: number][]
  delivery?: number
  isPaid?: boolean
  isCancelled?: boolean
  /** An order from before there were addresses, or one whose buyer was erased. */
  hasNoAddress?: boolean
}

/**
 * Writes an order into the tables, as a purchase of that moment would have left it, and gives back its id. For the tests
 * that need many, at moments and in countries that no purchase of today has. It promises no piece. Each line is of another
 * variant.
 */
export async function madeOrder(pool: Pool, made: Made = {}): Promise<string> {
  const {
    country = 'tn',
    at = new Date(),
    lines = [[1, 1000]],
    delivery = 0,
    isPaid = false,
    isCancelled = false,
  } = made
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO "order" (key, number, country, language, currency, needs_call, payment_state, ordered_at, cancelled_at,
       cancel_reason, delivery)
     VALUES ($1, $2, $3, 'fr', $4, true, $5, $6, $7, $8, $9) RETURNING id`,
    [
      randomUUID(),
      randomUUID(),
      country,
      made.currency ?? COUNTRIES[country].currency,
      isPaid ? 'paid' : 'waiting',
      at,
      isCancelled ? at : null,
      isCancelled ? 'other' : null,
      delivery,
    ],
  )
  const { id } = rows[0]!
  await pool.query(
    `INSERT INTO order_line (order_id, variant_id, place, name, colour, size, staff_name, staff_colour, staff_size, pieces,
       price, discount, tax_rate, tax)
     SELECT $1, id, at - 1, 'a', 'b', 'c', 'd', 'e', 'f', pieces, price, discount, 19, 0
     FROM (SELECT id, row_number() OVER (ORDER BY id) AS at FROM variant) AS variant
     JOIN jsonb_to_recordset($2) AS line (at int, pieces int, price int, discount int) USING (at)`,
    [id, JSON.stringify(lines.map(([pieces, price, discount = 0], at) => ({ at: at + 1, pieces, price, discount })))],
  )
  if (!made.hasNoAddress) {
    const { email = BUYER.email, name = BUYER.name, phone = BUYER.phone } = made
    await pool.query(
      `INSERT INTO order_address (order_id, email, name, phone, address_line1, town) VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, email, name, phone, BUYER.addressLine1, BUYER.town],
    )
  }
  return id
}
