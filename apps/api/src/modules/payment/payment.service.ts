import { Injectable } from '@nestjs/common'
import { COUNTRIES, type WayToPay } from '../../countries.js'
import { Database } from '../../database/database.js'
import { Refusal } from '../../problem-details.js'
import type { Order } from '../order/answers.js'
import { OrderService, type Purchase } from '../order/order.service.js'
import { PaymentRepository } from './payment.repository.js'

/** Whether somebody has to confirm an order by phone, by the way it is paid. All that the module `order` hears of that way. */
const NEEDS_CALL: Record<WayToPay, boolean> = { cash: true }

@Injectable()
export class PaymentService {
  constructor(
    private readonly database: Database,
    private readonly payments: PaymentRepository,
    private readonly orders: OrderService,
  ) {}

  /** Buys a bag: its order and its payment, or neither. The same key a second time gets the order of the first. */
  async buy({ wayToPay, ...purchase }: Purchase & { wayToPay: WayToPay }, moment: Date): Promise<Order> {
    const ways: readonly WayToPay[] = COUNTRIES[purchase.country].waysToPay
    if (!ways.includes(wayToPay)) throw new Refusal([{ field: '/wayToPay', code: 'unknown' }])
    // Everything is asked on the one connection of this save. The empty field: two orders got one number, three times.
    return await this.database.save('', async (tx) => {
      const { id, isNew, order } = await this.orders.place(purchase, NEEDS_CALL[wayToPay], moment, tx)
      if (isNew) await this.payments.add({ orderId: id, way: wayToPay, ...order.total }, tx)
      return order
    })
  }
}
