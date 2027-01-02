import type { Pool } from 'pg'
import type { Shop } from '../../src/database/shop-pool.js'

/**
 * Opens one more shop, with what the migration wrote for the first one: its bar, its place for the stock, and the rules of the
 * countries that ZIWI has by now. Until slice 7 of plan 12 there is no command for it.
 */
export async function openShop(pool: Pool, address: string): Promise<Shop & { id: string }> {
  const made = await pool.query<{ id: string }>('INSERT INTO shop (address) VALUES ($1) RETURNING id', [address])
  const { id } = made.rows[0]!
  for (const table of ['bar', 'stock_place']) await pool.query(`INSERT INTO ${table} (shop_id) VALUES ($1)`, [id])
  await pool.query(
    `INSERT INTO country_rule (shop_id, country, currency, delivery, free_from, return_days, return_fee)
     SELECT $1, country, currency, delivery, free_from, return_days, return_fee FROM country_rule
     WHERE shop_id = (SELECT id FROM shop WHERE address = 'ziwi')`,
    [id],
  )
  return { address, id }
}
