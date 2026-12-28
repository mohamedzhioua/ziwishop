import { Inject, Injectable } from '@nestjs/common'
import { price } from '../../check-values.js'
import { CONFIG, type Config } from '../../config.js'
import type { Transaction } from '../../database/database.js'
import type { Money } from './money.js'
import { PricingRepository } from './pricing.repository.js'

export interface NewPrice extends Money {
  variantId: string
  /** The moment from which it holds, in the future. Left out: from now on. */
  holdsFrom?: Date
}

@Injectable()
export class PricingService {
  /** The one currency that prices are written in so far. */
  readonly currency: string

  constructor(
    @Inject(CONFIG) config: Config,
    private readonly prices: PricingRepository,
  ) {
    this.currency = config.CURRENCY
  }

  /** Writes new prices beside the old ones, which stay. */
  async setPrices(prices: NewPrice[], now: Date, tx: Transaction): Promise<void> {
    const rows = prices.map(({ variantId, amount, currency, holdsFrom }) => {
      if (currency !== this.currency) throw new Error(`a price must be in ${this.currency}, not in ${currency}`)
      // The same rule as for a price from the form. The command that fills in products meets it here.
      if (!price.safeParse({ amount, currency }).success) {
        throw new Error(`a price must be a whole number of the smallest coin and at least 1, not ${amount}`)
      }
      if (holdsFrom && holdsFrom <= now) throw new Error('a price that starts later must start in the future')
      return { variantId, amount, currency, holdsFrom: holdsFrom ?? now }
    })
    await this.prices.add(rows, tx)
  }

  /** Writes a new price for each variant that costs something else at `now`. For the others nothing is written. */
  async changePrices(prices: Omit<NewPrice, 'holdsFrom'>[], now: Date, tx: Transaction): Promise<void> {
    const ids = prices.map(({ variantId }) => variantId)
    const today = await this.pricesAt(this.currency, now, ids, tx)
    const changed = prices.filter(({ variantId, amount, currency }) => {
      const price = today.get(variantId)
      return price?.amount !== amount || price.currency !== currency
    })
    if (changed.length > 0) await this.setPrices(changed, now, tx)
  }

  /** What each variant costs at `moment`, in one currency. A variant that has no such price then is not in it. */
  async pricesAt(currency: string, moment: Date, variantIds?: string[], tx?: Transaction): Promise<Map<string, Money>> {
    const rows = await this.prices.inForce(currency, moment, variantIds, tx)
    return new Map(rows.map(({ variantId, amount, currency }) => [variantId, { amount, currency }]))
  }
}
