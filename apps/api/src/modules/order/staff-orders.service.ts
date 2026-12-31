import { Injectable } from '@nestjs/common'
import type { Country } from '../../countries.js'
import { Database, type Transaction } from '../../database/database.js'
import type { Language } from '../../languages.js'
import { CatalogueService } from '../catalogue/catalogue.service.js'
import { StockService } from '../stock/stock.service.js'
import { cleanNumber } from './number.js'
import { oneByOne } from './one-by-one.js'
import { actsOf, nextOf, tabsOf, waitsOf, whyNot } from './order-state.js'
import type {
  AdminOrder,
  AdminOrderList,
  CancelReason,
  OrderAct,
  OrdersActedOn,
  OrderTab,
  WhyNot,
} from './staff-answers.js'
import { StaffOrdersRepository } from './staff-orders.repository.js'

interface AskedList {
  tab: OrderTab
  page: number
  size: number
  variant?: string
  /** As somebody typed it. */
  number?: string
}

/** What staff see of the orders, and what they do with them. */
@Injectable()
export class StaffOrdersService {
  constructor(
    private readonly database: Database,
    private readonly orders: StaffOrdersRepository,
    private readonly catalogue: CatalogueService,
    private readonly stock: StockService,
  ) {}

  /** One page of a tab at `moment`, and how many orders each tab has. */
  async list({ tab, page, size, variant, number }: AskedList, moment: Date): Promise<AdminOrderList> {
    const asked = { variantId: variant, number: number === undefined ? undefined : cleanNumber(number) }
    const counts = await this.orders.counts(asked)
    const total = counts[tab]
    const before = (page - 1) * size
    // A page beyond the end has nothing. Its number may be too large for the database.
    const rows = before < total ? await this.orders.page(tab, asked, before, size) : []
    const orders = rows.map(({ lines, address, currency, delivery, ...order }) => ({
      ...inAdmin(order, moment),
      name: address?.name ?? null,
      pieces: piecesOf(lines),
      piecesOfVariant: variant === undefined ? null : piecesOf(lines.filter(({ variantId }) => variantId === variant)),
      total: { amount: costOf(lines) + delivery, currency },
    }))
    return {
      page,
      size,
      total,
      counts,
      variant: variant === undefined ? null : await this.catalogue.variantForStaff(variant),
      orders,
    }
  }

  /** One order at `moment`, with what can be done to it. Null: none has this id. */
  async one(id: string, moment: Date): Promise<AdminOrder | null> {
    const order = await this.orders.one(id)
    if (order === null) return null
    const { lines, address, history, currency, delivery, returnDays, returnFee } = order
    const money = (amount: number) => ({ amount, currency })
    const both = inAdmin(order, moment)
    return {
      ...both,
      // As the country: only a purchase writes it.
      language: order.language as Language,
      confirmedAt: order.confirmedAt,
      cancelledAt: order.cancelledAt,
      cancelReason: order.cancelReason,
      lines: lines.map(({ staffName, staffColour, staffSize, pieces, price }) => ({
        name: staffName,
        colour: staffColour,
        size: staffSize,
        pieces,
        price: money(price),
      })),
      costs: {
        pieces: money(costOf(lines)),
        delivery: money(delivery),
        total: money(costOf(lines) + delivery),
      },
      // Nobody had said it yet: a rule has at least 1 day.
      returnRule: returnDays === 0 ? null : { days: returnDays, fee: money(returnFee) },
      address,
      history,
      next: nextOf(both.acts),
    }
  }

  /** Somebody called, and the buyer wants each of these. */
  async confirm(ids: string[], moment: Date): Promise<OrdersActedOn> {
    return await oneByOne(this.database, ids, (id, tx) =>
      this.act('confirm', id, tx, () => this.orders.change(id, { confirmedAt: moment }, 'confirmed', moment, tx)),
    )
  }

  /** Each of these is not sent any more, and its pieces are free again. */
  async cancel(ids: string[], cancelReason: CancelReason, moment: Date): Promise<OrdersActedOn> {
    return await oneByOne(this.database, ids, (id, tx) =>
      this.act(
        'cancel',
        id,
        tx,
        async () => {
          await this.orders.change(id, { cancelledAt: moment, cancelReason }, 'cancelled', moment, tx)
          // The order of all locks: the order, then its stock lines.
          await this.stock.free(id, tx)
        },
        cancelReason,
      ),
    )
  }

  /** For `payment`, in its transaction: the money of an order came. It gives back why not, and then nothing was written. */
  async moneyReceived(id: string, moment: Date, tx: Transaction): Promise<WhyNot | null> {
    return await this.act('money-received', id, tx, () =>
      this.orders.change(id, { paymentState: 'paid' }, 'paid', moment, tx),
    )
  }

  /** The same for money that was marked by mistake. */
  async moneyTakenBack(id: string, moment: Date, tx: Transaction): Promise<WhyNot | null> {
    return await this.act('money-taken-back', id, tx, () =>
      this.orders.change(id, { paymentState: 'waiting' }, 'not-paid', moment, tx),
    )
  }

  /**
   * Takes the order, asks the rules, and only then writes. So of two people who press at once the second one reads what the
   * first one wrote.
   */
  private async act(
    act: OrderAct,
    id: string,
    tx: Transaction,
    write: () => Promise<void>,
    reason?: CancelReason,
  ): Promise<WhyNot | null> {
    const order = await this.orders.take(id, tx)
    if (order === null) return 'unknown'
    const why = whyNot(act, order, reason)
    if (why === null) await write()
    return why
  }
}

type Row = NonNullable<Awaited<ReturnType<StaffOrdersRepository['one']>>>
type Lines = Pick<Row['lines'][number], 'pieces' | 'price' | 'discount'>[]

const piecesOf = (lines: { pieces: number }[]) => lines.reduce((sum, { pieces }) => sum + pieces, 0)
const costOf = (lines: Lines) => lines.reduce((sum, { pieces, price, discount }) => sum + pieces * price - discount, 0)

/** What the list and the page of one order both say. */
function inAdmin(
  order: Omit<
    Row,
    'lines' | 'address' | 'history' | 'language' | 'currency' | 'delivery' | 'cancelReason' | 'returnDays' | 'returnFee'
  >,
  moment: Date,
) {
  const { id, number, orderedAt, country, paymentState, deliveryState } = order
  return {
    id,
    number,
    orderedAt,
    // Only a purchase writes it, and it checks the country.
    country: country as Country,
    tabs: tabsOf(order),
    waits: waitsOf(order, moment),
    paymentState,
    deliveryState,
    acts: actsOf(order),
  }
}
