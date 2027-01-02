import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common'
import { from, lastValueFrom, type Observable } from 'rxjs'
import { Database } from '../database/database.js'
import { inShop, type Shop } from '../database/shop-pool.js'
import { NoShop } from '../problem-details.js'

/** Each request is answered for the shop in its address, and for no other. It comes before every check of what was sent. */
@Injectable()
export class ShopOfRequest implements NestInterceptor {
  constructor(private readonly database: Database) {}

  async intercept(context: ExecutionContext, next: CallHandler<unknown>): Promise<Observable<unknown>> {
    const { shop: address } = context.switchToHttp().getRequest<{ params: { shop?: string } }>().params
    // Whether the API runs, and which shops there are. It works for no shop, so it gets no row of any.
    if (address === undefined) return next.handle()
    const shop = await this.shopAt(address)
    return from(inShop(shop, () => lastValueFrom(next.handle())))
  }

  /** While the database does not answer, what needs none is answered all the same. The first question to it then fails. */
  private async shopAt(address: string): Promise<Shop> {
    try {
      return await this.database.shopAt(address)
    } catch (error) {
      if (error instanceof NoShop) throw error
      return { address, id: () => Promise.reject(error as Error) }
    }
  }
}
