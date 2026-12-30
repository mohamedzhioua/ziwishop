import { Injectable } from '@nestjs/common'
import type { WayToPay } from '../../countries.js'
import type { Transaction } from '../../database/database.js'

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
}
