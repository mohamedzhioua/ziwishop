import type { INestApplicationContext } from '@nestjs/common'
import { Database } from './database/database.js'
import { inShop, type Shop } from './database/shop-pool.js'
import { JOBS, type JobName, type Kind } from './known-jobs.js'
import { BagService } from './modules/bag/bag.service.js'
import { OrderEmailService } from './modules/order/order-email.service.js'
import { OrderService } from './modules/order/order.service.js'
import { PaymentService } from './modules/payment/payment.service.js'
import { StockService } from './modules/stock/stock.service.js'
import { FailedInShops, type Work } from './work-list.js'

/**
 * What each job does, in the shop that it names. One that comes by the clock names none, and is done for all shops. What it does
 * stands in the module that owns the tables.
 */
export function jobsOf(app: INestApplicationContext): Record<JobName, Work> {
  const of = { strict: false }
  const works: Record<JobName, Work> = {
    'free-what-ran-out': () => app.get(StockService, of).freeWhatRanOut(new Date()),
    'forget-browsers': () => app.get(OrderService, of).forgetBrowsers(new Date()),
    'delete-old-bags': () => app.get(BagService, of).deleteOld(new Date()),
    'send-order-email': ({ orderId }, isLastTry) => app.get(PaymentService, of).sendEmail(orderId!, isLastTry),
    'send-note-email': ({ noteId }, isLastTry) => app.get(OrderEmailService, of).sendNote(noteId!, isLastTry),
  }
  const database = app.get(Database, of)
  const inItsShops = ([name, work]: [string, Work]): [string, Work] => {
    const { every }: Kind = JOBS[name as JobName]
    return [
      name,
      async (ids, isLastTry) => {
        const shops = every ? await database.allShops() : [await database.shopWith(ids.shop!)]
        await oneAfterTheOther(shops, () => work(ids, isLastTry))
      },
    ]
  }
  return Object.fromEntries(Object.entries(works).map(inItsShops)) as Record<JobName, Work>
}

/** A shop in which it fails keeps no other one from its turn. */
async function oneAfterTheOther(shops: Shop[], work: () => Promise<void>): Promise<void> {
  const failures: FailedInShops['failures'] = []
  for (const shop of shops) {
    await inShop(shop, work).catch((error: unknown) => failures.push({ shop: shop.address, error }))
  }
  if (failures.length > 0) throw new FailedInShops(failures)
}
