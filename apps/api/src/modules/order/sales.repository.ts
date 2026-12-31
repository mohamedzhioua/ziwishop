import { Injectable } from '@nestjs/common'
import { param } from '@prisma/orm-postgres/runtime'
import { COUNTRIES, type Country } from '../../countries.js'
import { Database } from '../../database/database.js'
import { BOUGHT } from './bought.js'

/** Adds up what was sold. It only reads. */
@Injectable()
export class SalesRepository {
  constructor(private readonly database: Database) {}

  /** What was bought in a country from the first of these moments to the second, both with it, in the currency of the country. */
  async sold(country: Country, from: Date, until: Date): Promise<{ orders: number; pieces: number; total: number }> {
    const { client } = this.database
    const { sql } = client.raw
    const { isBought, total } = BOUGHT(sql)
    const [where, currency] = [country, COUNTRIES[country].currency].map((text) =>
      param(text, { codecId: 'pg/text@1' }),
    )
    const [first, last] = [from, until].map((moment) => param(moment, { codecId: 'pg/timestamptz-date@1' }))
    const sold = sql`
      SELECT count(*)::int AS orders, coalesce(sum(pieces), 0)::bigint AS pieces, coalesce(sum(total), 0)::bigint AS total
      FROM (
        SELECT ${total} AS total, (SELECT sum(pieces) FROM order_line WHERE order_id = "order".id) AS pieces
        FROM "order" WHERE country = ${where!} AND currency = ${currency!} AND ${isBought}
          AND ordered_at BETWEEN ${first!} AND ${last!}
      ) AS made`.returnsRow({ orders: 'pg/int4@1', pieces: 'pg/int8number@1', total: 'pg/int8number@1' })
    const [row] = await client.query(sold.build())
    return row!
  }
}
