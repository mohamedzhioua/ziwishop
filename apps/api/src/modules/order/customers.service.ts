import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import type { Customer, CustomerList, ListedCustomer } from './customer-answers.js'
import { CustomersRepository } from './customers.repository.js'
import { StaffOrdersService } from './staff-orders.service.js'

interface Page {
  page: number
  size: number
}

/** The customers, for staff. Nobody has an account: they are read from the orders, and kept nowhere else. */
@Injectable()
export class CustomersService {
  constructor(
    private readonly customers: CustomersRepository,
    private readonly orders: StaffOrdersService,
  ) {}

  async list({ page, size, search }: Page & { search: string | null }): Promise<CustomerList> {
    const total = await this.customers.count(search)
    const before = (page - 1) * size
    // A page beyond the end has nothing. Its number may be too large for the database.
    const found = before < total ? await this.customers.page(search, before, size) : []
    const named = found.length === 0 ? [] : await this.named(found)
    // Without the phone number: whoever wants to call somebody opens their page.
    return { page, size, total, customers: named.map(({ customer }) => customer) }
  }

  /** The customer whose order this is, at `moment`. Null: there is no such order, or its buyer was erased. */
  async one(orderId: string, asked: Page, moment: Date): Promise<Customer | null> {
    const customer = await this.customers.whoseIs(orderId)
    if (customer === null) return null
    const [[named], { page, size, total, orders }] = await Promise.all([
      this.named([customer]),
      this.orders.list({ tab: 'all', customer, ...asked }, moment),
    ])
    // Erased since the first question.
    return named === undefined
      ? null
      : { ...named.customer, phone: named.phone, pastOrders: { page, size, total, orders } }
  }

  /** What an answer says of each of these, in this order. */
  private async named(customers: string[]): Promise<{ customer: ListedCustomer; phone: string | null }[]> {
    const [newest, sums] = await Promise.all([this.customers.newest(customers), this.customers.sums(customers)])
    const countries = Object.keys(COUNTRIES)
    return newest
      .toSorted((a, b) => customers.indexOf(a.who) - customers.indexOf(b.who))
      .map(({ who, phone, ...last }) => {
        const theirs = sums
          .filter((sum) => sum.who === who)
          .toSorted((a, b) => countries.indexOf(a.country) - countries.indexOf(b.country))
        const orders = theirs.reduce((sum, { orders }) => sum + orders, 0)
        const customer = {
          ...last,
          orders,
          cancelled: orders - theirs.reduce((sum, { bought }) => sum + bought, 0),
          bought: theirs
            .filter(({ bought }) => bought > 0)
            .map(({ country, currency, bought, total }) => ({
              // Only a purchase writes it, and it checks the country.
              country: country as Country,
              orders: bought,
              total: { amount: total, currency },
            })),
        }
        return { customer, phone }
      })
  }
}
