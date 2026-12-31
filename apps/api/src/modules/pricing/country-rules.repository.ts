import { Injectable } from '@nestjs/common'
import type { Country } from '../../countries.js'
import { Database, type Transaction } from '../../database/database.js'

export interface StoredRule {
  currency: string
  delivery: number
  /** Null: no delivery is ever free. */
  freeFrom: number | null
  returnDays: number
  returnFee: number
}

/** The only code that reads or writes the rules of the countries. */
@Injectable()
export class CountryRulesRepository {
  constructor(private readonly database: Database) {}

  /** The rule of this country, or of each that has one. */
  async stored(country?: Country, tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    const rules = orm.public.CountryRule.select(
      'country',
      'version',
      'currency',
      'delivery',
      'freeFrom',
      'returnDays',
      'returnFee',
    )
    return await (country ? rules.where({ country }) : rules).all()
  }

  /** The first rule of a country. When there is one by now, PostgreSQL refuses it as a double. */
  async add(country: Country, rule: StoredRule, tx: Transaction): Promise<void> {
    await tx.orm.public.CountryRule.createAll([{ country, ...rule }])
  }

  /** False: it is no longer in this version. One statement compares, writes and raises. */
  async change(country: Country, version: number, rule: StoredRule, tx: Transaction): Promise<boolean> {
    const changed = await tx.orm.public.CountryRule.where({ country, version }).updateAndCount({
      ...rule,
      version: version + 1,
    })
    return changed === 1
  }
}
