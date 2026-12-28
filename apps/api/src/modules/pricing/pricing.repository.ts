import { Injectable } from '@nestjs/common'
import { and } from '@prisma/orm-postgres/orm-client'
import { Database, type Transaction } from '../../database/database.js'

export interface PriceRow {
  variantId: string
  amount: number
  currency: string
  holdsFrom: Date
}

@Injectable()
export class PricingRepository {
  constructor(private readonly database: Database) {}

  async add(rows: PriceRow[], tx: Transaction): Promise<void> {
    await tx.orm.public.Price.createAll(rows)
  }

  /**
   * For each variant the row in this currency, or in each of these, with the latest start that is not after `moment`; of two
   * with one start, the last written.
   */
  async inForce(
    currency: string | readonly string[],
    moment: Date,
    variantIds: string[],
    tx?: Transaction,
  ): Promise<PriceRow[]> {
    const { orm } = tx ?? this.database.client
    return await orm.public.Price.where((price) =>
      and(price.currency.in([currency].flat()), price.holdsFrom.lte(moment), price.variantId.in(variantIds)),
    )
      .orderBy([
        (price) => price.variantId.asc(),
        (price) => price.currency.asc(),
        (price) => price.holdsFrom.desc(),
        (price) => price.id.desc(),
      ])
      .distinctOn('variantId', 'currency')
      .select('variantId', 'amount', 'currency', 'holdsFrom')
      .all()
  }

  /** The ids of the variants with such a row. This asks nothing yet: it is a part of the question of another module. */
  begun(currency: string, moment: Date) {
    return this.database.client.sql.public.price
      .select('variant_id')
      .where((price, fns) => fns.and(fns.eq(price.currency, currency), fns.lte(price.holds_from, moment)))
  }
}
