import { Injectable } from '@nestjs/common'
import type { WayToPay } from '../../countries.js'
import type { Transaction } from '../../database/database.js'
import type { PaymentState } from '../order/staff-answers.js'

/** The only code that reads or writes the table of the payments. */
@Injectable()
export class PaymentRepository {
  /** So much is to be paid for an order, in this way. It waits for the money. */
  async add(
    payment: { orderId: string; way: WayToPay; amount: number; currency: string },
    tx: Transaction,
  ): Promise<void> {
    await tx.orm.public.Payment.createAll([payment])
  }

  /** How the payment of an order stands from now on. The caller has taken the order. */
  async setState(orderId: string, state: PaymentState, tx: Transaction): Promise<void> {
    await tx.orm.public.Payment.where({ orderId }).updateAndCount({ state })
  }
}
