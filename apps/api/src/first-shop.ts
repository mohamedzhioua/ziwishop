import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common'
import { from, lastValueFrom, type Observable } from 'rxjs'
import { Database } from './database/database.js'
import { inShop } from './database/shop-pool.js'
import { HealthController } from './health/health.controller.js'

/**
 * The one shop that the API works for today. Slice 3 of plan 12 ends this file: a request then has its shop in its address, and a
 * job its shop beside its ids.
 */
const FIRST_SHOP = 'ziwi'

/** Does `work` for that shop. Three call it: `ShopOfRequest` for each request, `jobs.ts` for each job, and `fillIn()`. */
export const inFirstShop = async <Result>(database: Database, work: () => Promise<Result>): Promise<Result> =>
  await inShop(() => database.shopAt(FIRST_SHOP), work)

/** Each request is answered for one shop. Whether the API runs and its database answers is no question to a shop. */
@Injectable()
export class ShopOfRequest implements NestInterceptor {
  constructor(private readonly database: Database) {}

  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    if (context.getClass() === HealthController) return next.handle()
    return from(inFirstShop(this.database, () => lastValueFrom(next.handle())))
  }
}
