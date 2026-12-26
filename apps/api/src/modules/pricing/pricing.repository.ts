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
   * For each variant the row in this currency with the latest start that is not after `moment`; of two with one start, the
   * last written.
   */
  async inForce(currency: string, moment: Date, variantIds?: string[], tx?: Transaction): Promise<PriceRow[]> {
    const { orm } = tx ?? this.database.client
    return await orm.public.Price.where((price) => {
      const begun = and(price.currency.eq(currency), price.holdsFrom.lte(moment))
      return variantIds === undefined ? begun : and(begun, price.variantId.in(variantIds))
    })
      .orderBy([(price) => price.variantId.asc(), (price) => price.holdsFrom.desc(), (price) => price.id.desc()])
      .distinctOn('variantId')
      .select('variantId', 'amount', 'currency', 'holdsFrom')
      .all()
  }
}
