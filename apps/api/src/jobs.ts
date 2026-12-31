import type { INestApplicationContext } from '@nestjs/common'
import { BagService } from './modules/bag/bag.service.js'
import { OrderService } from './modules/order/order.service.js'
import { StockService } from './modules/stock/stock.service.js'
import type { Job } from './work-list.js'

/** Every job of the API, with its time. What each does stands in the module that owns the tables. */
export function jobsOf(app: INestApplicationContext): Job[] {
  const of = { strict: false }
  return [
    {
      name: 'free-what-ran-out',
      every: '* * * * *',
      run: () => app.get(StockService, of).freeWhatRanOut(new Date()),
    },
    {
      name: 'forget-by-night',
      every: '30 3 * * *',
      run: async () => {
        await app.get(OrderService, of).forgetBrowsers(new Date())
        await app.get(BagService, of).deleteOld(new Date())
      },
    },
  ]
}
