import { setTimeout as pause } from 'node:timers/promises'
import { Injectable } from '@nestjs/common'
import type { Country, WayToPay } from '../../countries.js'
import type { Language } from '../../languages.js'
import { Mailer, NotSent } from '../../mail/mailer.js'
import { orderEmail } from '../../mail/order-email.js'
import { OrderRepository, type OrderForEmail } from './order.repository.js'

/** So long it tries to write down that an e-mail went out, in milliseconds. */
const WRITES = 2 * 60_000
const WRITES_AGAIN = 1_000

/** The e-mail that a buyer gets for an order. The list of work calls it: no purchase waits for a mail server. */
@Injectable()
export class OrderEmailService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly mailer: Mailer,
  ) {}

  /**
   * Sends it, unless that was done or given up before, and writes into the history what became of it. When it throws, it is to be
   * tried again. `payment` says how the order is paid. What can still go out twice stands in the README of `src/mail/`.
   */
  async send(orderId: string, way: WayToPay, isLastTry: boolean): Promise<void> {
    await this.orders.holdingAddress(orderId, async (order) => {
      if (order === null || order.history.some(({ event }) => event === 'mail-sent' || event === 'mail-given-up'))
        return
      const { address, cancelledAt } = order
      // To an order that staff have cancelled meanwhile, "we will call you" is wrong.
      if (address === null || cancelledAt !== null || !this.mailer.isOn) {
        return await this.orders.addEmailEvent(orderId, 'mail-given-up', new Date())
      }
      try {
        const { email: to, ...where } = address
        await this.mailer.send({ id: `order.${orderId}`, to, ...orderEmail(inEmail(order, where, way)) })
      } catch (error) {
        const isForGood = error instanceof NotSent && error.isForGood
        if (isForGood || isLastTry) await this.orders.addEmailEvent(orderId, 'mail-given-up', new Date())
        // So the list of work logs it. When it comes again, there is nothing left to do.
        throw error
      }
      await this.writeSent(orderId, new Date())
    })
  }

  /** It is out. Without this line it goes out again, so a database that is away for a moment is asked again. */
  private async writeSent(orderId: string, moment: Date): Promise<void> {
    const from = performance.now()
    for (;;) {
      try {
        return await this.orders.addEmailEvent(orderId, 'mail-sent', moment)
      } catch (error) {
        if (performance.now() - from > WRITES) throw error
        await pause(WRITES_AGAIN)
      }
    }
  }
}

const inEmail = (
  order: OrderForEmail,
  address: Omit<NonNullable<OrderForEmail['address']>, 'email'>,
  way: WayToPay,
) => ({
  ...order,
  // Only a purchase writes these two, and it checks them.
  country: order.country as Country,
  language: order.language as Language,
  waitsForCall: order.needsCall && order.confirmedAt === null,
  address,
  way,
})
