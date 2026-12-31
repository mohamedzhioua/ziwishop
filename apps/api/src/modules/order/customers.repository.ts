import { Injectable } from '@nestjs/common'
import { param } from '@prisma/orm-postgres/runtime'
import { Database } from '../../database/database.js'
import { BOUGHT } from './bought.js'

/**
 * Reads the customers from the orders: all orders with one e-mail address are of one customer, whatever its capitals.
 * Below, `who` is that address in small letters. Only the database makes them small, so both sides of a comparison are
 * made in the same way. An order without an address belongs to nobody.
 */
@Injectable()
export class CustomersRepository {
  constructor(private readonly database: Database) {}

  /** How many customers have this in their address, or in the name of one of their orders. Null: all of them. */
  async count(search: string | null): Promise<number> {
    const { client } = this.database
    const { sql } = client.raw
    const count = sql`SELECT count(*)::int AS customers FROM (
      SELECT FROM order_address GROUP BY lower(email) HAVING ${this.isFound(search)}) AS customer`
    const [row] = await client.query(count.returnsRow({ customers: 'pg/int4@1' }).build())
    return row!.customers
  }

  /** One page of them, whoever ordered last first. */
  async page(search: string | null, before: number, size: number): Promise<string[]> {
    const { client } = this.database
    const { sql } = client.raw
    const [limit, offset] = [size, before].map((number) => param(number, { codecId: 'pg/int4@1' }))
    const page = sql`
      SELECT lower(email) AS who FROM order_address JOIN "order" ON "order".id = order_id
      GROUP BY who HAVING ${this.isFound(search)}
      ORDER BY max(ordered_at) DESC, who LIMIT ${limit!} OFFSET ${offset!}`
    return (await client.query(page.returnsRow({ who: 'pg/text@1' }).build())).map(({ who }) => who)
  }

  /** Whose order this is. Null: there is no such order, or it has no address. */
  async whoseIs(orderId: string): Promise<string | null> {
    const { client } = this.database
    const id = param(orderId, { codecId: 'pg/uuid@1' })
    const whose = client.raw.sql`SELECT lower(email) AS who FROM order_address WHERE order_id = ${id}`
    const [row] = await client.query(whose.returnsRow({ who: 'pg/text@1' }).build())
    return row?.who ?? null
  }

  /** The newest order of each of these customers: it says how somebody is called now. */
  async newest(customers: string[]) {
    const { client } = this.database
    const newest = client.raw.sql`
      SELECT DISTINCT ON (lower(email)) lower(email) AS who, "order".id, name, email, phone, ordered_at AS "lastOrderedAt"
      FROM order_address JOIN "order" ON "order".id = order_id
      WHERE ${this.isOneOf(customers)} ORDER BY lower(email), ordered_at DESC, "order".id DESC`
    const row = {
      who: 'pg/text@1',
      id: 'pg/uuid@1',
      name: 'pg/text@1',
      email: 'pg/text@1',
      phone: { codecId: 'pg/text@1', nullable: true },
      lastOrderedAt: 'pg/timestamptz-date@1',
    } as const
    return await client.query(newest.returnsRow(row).build())
  }

  /** What each of these customers ordered, for each country and currency by itself. */
  async sums(customers: string[]) {
    const { client } = this.database
    const { sql } = client.raw
    const { isBought, total } = BOUGHT(sql)
    const sums = sql`
      SELECT lower(email) AS who, country, currency, count(*)::int AS orders,
        count(*) FILTER (WHERE ${isBought})::int AS bought,
        coalesce(sum(${total}) FILTER (WHERE ${isBought}), 0)::bigint AS total
      FROM order_address JOIN "order" ON "order".id = order_id
      WHERE ${this.isOneOf(customers)} GROUP BY who, country, currency ORDER BY currency`
    const row = {
      who: 'pg/text@1',
      country: 'pg/text@1',
      currency: 'pg/text@1',
      orders: 'pg/int4@1',
      bought: 'pg/int4@1',
      total: 'pg/int8number@1',
    } as const
    return await client.query(sums.returnsRow(row).build())
  }

  /** `position` knows no signs that stand for others, so `%` finds only itself. */
  private isFound(search: string | null) {
    const { sql } = this.database.client.raw
    if (search === null) return sql`true`.returns('pg/bool@1')
    const part = sql`lower(${param(search, { codecId: 'pg/text@1' })})`.returns('pg/text@1')
    return sql`bool_or(position(${part} IN lower(name)) > 0 OR position(${part} IN lower(email)) > 0)`.returns(
      'pg/bool@1',
    )
  }

  private isOneOf(customers: string[]) {
    const all = param(JSON.stringify(customers), { codecId: 'pg/text@1' })
    return this.database.client.raw
      .sql`lower(email) IN (SELECT json_array_elements_text(CAST(${all} AS json)))`.returns('pg/bool@1')
  }
}
