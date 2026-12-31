import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import type { Money } from '../pricing/money.js'
import { SalesRepository } from './sales.repository.js'

export interface Sales {
  orders: number
  sales: Money
  /** What one order costs in the middle, in whole coins. Null: there is no order. */
  average: Money | null
  pieces: number
}

/** The numbers of the orders. */
@Injectable()
export class SalesService {
  constructor(private readonly sales: SalesRepository) {}

  /** What was bought in a country from the first of these moments to the second. An order counts as it is now. */
  async of(country: Country, from: Date, until: Date): Promise<Sales> {
    const { orders, pieces, total } = await this.sales.sold(country, from, until)
    const money = (amount: number): Money => ({ amount, currency: COUNTRIES[country].currency })
    return { orders, sales: money(total), average: orders === 0 ? null : money(Math.round(total / orders)), pieces }
  }
}
