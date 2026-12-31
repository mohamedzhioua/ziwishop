import { Injectable } from '@nestjs/common'
import { COUNTRIES, type WayToPay } from '../../countries.js'
import { Database } from '../../database/database.js'
import { Refusal } from '../../problem-details.js'
import { WorkList } from '../../work-list.js'
import type { Order } from '../order/answers.js'
import { oneByOne } from '../order/one-by-one.js'
import { OrderEmailService } from '../order/order-email.service.js'
import { OrderService, type Purchase } from '../order/order.service.js'
import type { OrdersActedOn } from '../order/staff-answers.js'
import { StaffOrdersService } from '../order/staff-orders.service.js'
import { PaymentRepository } from './payment.repository.js'

/** Whether somebody has to confirm an order by phone, by the way it is paid. All that the module `order` hears of that way. */
const NEEDS_CALL: Record<WayToPay, boolean> = { cash: true }

@Injectable()
export class PaymentService {
  constructor(
    private readonly database: Database,
    private readonly payments: PaymentRepository,
    private readonly orders: OrderService,
    private readonly staffOrders: StaffOrdersService,
    private readonly emails: OrderEmailService,
    private readonly work: WorkList,
  ) {}

  /** Buys a bag: its order, its payment and the job that sends its e-mail, or none of them. The same key a second time gets the order of the first. */
  async buy({ wayToPay, ...purchase }: Purchase & { wayToPay: WayToPay }, moment: Date): Promise<Order> {
    const ways: readonly WayToPay[] = COUNTRIES[purchase.country].waysToPay
    if (!ways.includes(wayToPay)) throw new Refusal([{ field: '/wayToPay', code: 'unknown' }])
    // Everything is asked on the one connection of this save. The empty field: two orders got one number, three times.
    return await this.database.save('', async (tx) => {
      const { id, isNew, order } = await this.orders.place(purchase, NEEDS_CALL[wayToPay], moment, tx)
      if (isNew) {
        await this.payments.add({ orderId: id, way: wayToPay, ...order.total }, tx)
        await this.work.add('send-order-email', { orderId: id }, tx)
      }
      return order
    })
  }

  /** For the list of work: sends the e-mail of an order. Only this module knows how it is paid, and the e-mail says so. */
  async sendEmail(orderId: string, isLastTry: boolean): Promise<void> {
    const way = await this.payments.wayOf(orderId)
    if (way !== null) await this.emails.send(orderId, way, isLastTry)
  }

  /** The money of each of these orders came. The order and its payment say so together, or neither does. */
  async received(ids: string[], moment: Date): Promise<OrdersActedOn> {
    return await oneByOne(this.database, ids, async (id, tx) => {
      const why = await this.staffOrders.moneyReceived(id, moment, tx)
      if (why === null) await this.payments.setState(id, 'paid', tx)
      return why
    })
  }

  /** That it came was a mistake: each of these waits for its money again. */
  async takenBack(ids: string[], moment: Date): Promise<OrdersActedOn> {
    return await oneByOne(this.database, ids, async (id, tx) => {
      const why = await this.staffOrders.moneyTakenBack(id, moment, tx)
      if (why === null) await this.payments.setState(id, 'waiting', tx)
      return why
    })
  }
}
