import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import { Database, type Transaction } from '../../database/database.js'
import { Refusal } from '../../problem-details.js'
import { blocksOf, type AllCountrySettings, type CountryRule, type CountrySettings } from './country-rule.js'
import { CountryRulesRepository, type StoredRule } from './country-rules.repository.js'

type Stored = Awaited<ReturnType<CountryRulesRepository['stored']>>[number]

@Injectable()
export class CountryRulesService {
  constructor(
    private readonly database: Database,
    private readonly rules: CountryRulesRepository,
  ) {}

  /**
   * What this country asks for a delivery and a return, now. Null: staff have not said so yet, and then nobody can buy there. A
   * caller with a transaction hands it on.
   */
  async ruleOf(country: Country, tx?: Transaction): Promise<CountryRule | null> {
    const [stored] = await this.rules.stored(country, tx)
    return stored ? ruleIn(stored) : null
  }

  /** Every country with its rule, for staff. */
  async all(): Promise<AllCountrySettings> {
    const stored = new Map((await this.rules.stored()).map((rule) => [rule.country, rule]))
    return {
      countries: (Object.keys(COUNTRIES) as Country[]).map((country) => settingsOf(country, stored.get(country))),
    }
  }

  /** Keeps the rule as it was sent, if nobody has saved one since that version was opened. Null: there was none then. */
  async save(country: Country, version: number | null, sent: CountryRule): Promise<CountrySettings> {
    const { currency } = COUNTRIES[country]
    const { delivery, freeFrom, returnDays, returnFee } = sent
    const wrong = Object.entries({ delivery, freeFrom, returnFee }).filter(
      ([, money]) => money !== null && money.currency !== currency,
    )
    if (wrong.length > 0) {
      throw new Refusal(wrong.map(([field]) => ({ field: `/${field}/currency`, code: 'unknown' })))
    }
    const rule: StoredRule = {
      currency,
      delivery: delivery.amount,
      freeFrom: freeFrom?.amount ?? null,
      returnDays,
      returnFee: returnFee.amount,
    }
    // Two first ones at once: the second is refused as a double each time, and `save` then says `changed` at this field.
    return await this.database.save('/version', async (tx) => {
      if (version === null) await this.rules.add(country, rule, tx)
      else if (!(await this.rules.change(country, version, rule, tx))) {
        throw new Refusal([{ field: '/version', code: 'changed' }])
      }
      const [stored] = await this.rules.stored(country, tx)
      return settingsOf(country, stored)
    })
  }
}

const ruleIn = ({ currency, delivery, freeFrom, returnDays, returnFee }: Stored): CountryRule => ({
  delivery: { amount: delivery, currency },
  freeFrom: freeFrom === null ? null : { amount: freeFrom, currency },
  returnDays,
  returnFee: { amount: returnFee, currency },
})

const settingsOf = (country: Country, stored: Stored | undefined): CountrySettings => {
  const { currency, taxRate, waysToPay } = COUNTRIES[country]
  const rule = stored ? ruleIn(stored) : null
  const noCheckout = blocksOf(country, rule)
  return { country, currency, taxRate, waysToPay, version: stored?.version ?? null, rule, noCheckout }
}
