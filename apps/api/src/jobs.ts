import type { INestApplicationContext } from '@nestjs/common'
import type { JobName } from './known-jobs.js'
import { BagService } from './modules/bag/bag.service.js'
import { OrderEmailService } from './modules/order/order-email.service.js'
import { OrderService } from './modules/order/order.service.js'
import { PaymentService } from './modules/payment/payment.service.js'
import { StockService } from './modules/stock/stock.service.js'
import type { Work } from './work-list.js'

/** What each job does. It stands in the module that owns the tables. */
export function jobsOf(app: INestApplicationContext): Record<JobName, Work> {
  const of = { strict: false }
  return {
    'free-what-ran-out': () => app.get(StockService, of).freeWhatRanOut(new Date()),
    'forget-browsers': () => app.get(OrderService, of).forgetBrowsers(new Date()),
    'delete-old-bags': () => app.get(BagService, of).deleteOld(new Date()),
    'send-order-email': ({ orderId }, isLastTry) => app.get(PaymentService, of).sendEmail(orderId!, isLastTry),
    'send-note-email': ({ noteId }, isLastTry) => app.get(OrderEmailService, of).sendNote(noteId!, isLastTry),
  }
}
