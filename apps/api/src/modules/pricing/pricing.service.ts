import { Injectable } from '@nestjs/common'
import { price } from '../../check-values.js'
import { CURRENCIES } from '../../currencies.js'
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
  constructor(private readonly prices: PricingRepository) {}

  /** Writes new prices beside the old ones, which stay. */
  async setPrices(prices: NewPrice[], now: Date, tx: Transaction): Promise<void> {
    const rows = prices.map(({ variantId, amount, currency, holdsFrom }) => {
      // The same rule as for a price from the form. The command that fills in products meets it here.
      if (!price.safeParse({ amount, currency }).success) {
        const rule = `a whole number of the smallest coin and at least 1, in ${CURRENCIES.join(', ')}`
        throw new Error(`a price must be ${rule}, not ${amount} ${currency}`)
      }
      if (holdsFrom && holdsFrom <= now) throw new Error('a price that starts later must start in the future')
      return { variantId, amount, currency, holdsFrom: holdsFrom ?? now }
    })
    await this.prices.add(rows, tx)
  }

  /** Writes each of these prices that is another one at `now`, in its currency. For the others nothing is written. */
  async changePrices(prices: Omit<NewPrice, 'holdsFrom'>[], now: Date, tx: Transaction): Promise<void> {
    const ids = [...new Set(prices.map(({ variantId }) => variantId))]
    const today = await this.pricesInEachCurrency(now, ids, tx)
    const changed = prices.filter(({ variantId, amount, currency }) => today.get(variantId)?.[currency] !== amount)
    if (changed.length > 0) await this.setPrices(changed, now, tx)
  }

  /** What each variant costs at `moment`, in one currency. A variant that has no such price then is not in it. */
  async pricesAt(currency: string, moment: Date, variantIds: string[], tx?: Transaction): Promise<Map<string, Money>> {
    const rows = await this.prices.inForce(currency, moment, variantIds, tx)
    return new Map(rows.map(({ variantId, amount, currency }) => [variantId, { amount, currency }]))
  }

  /**
   * The variants that `pricesAt` would have a price for, as a part of a question to the database: `variant.id in (...)`. For
   * a list that is cut into pages by it. Whoever puts it into theirs never names the table of the prices.
   */
  variantsWithPrice(currency: string, moment: Date) {
    return this.prices.begun(currency, moment)
  }

  /**
   * What each of these variants costs at `moment`: the amount by its currency. A currency without a price then is not there,
   * and neither is a variant that has none at all.
   */
  async pricesInEachCurrency(
    moment: Date,
    variantIds: string[],
    tx?: Transaction,
  ): Promise<Map<string, Record<string, number>>> {
    const prices = new Map<string, Record<string, number>>()
    for (const { variantId, amount, currency } of await this.prices.inForce(CURRENCIES, moment, variantIds, tx)) {
      prices.set(variantId, { ...prices.get(variantId), [currency]: amount })
    }
    return prices
  }
}
