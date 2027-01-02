import { Get, Header, Inject, Query, Req } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { cookieIn } from '../../bag-cookie.js'
import { country } from '../../check-values.js'
import { CONFIG, type Config } from '../../config.js'
import { ShopRoutes } from '../../shops/routes.js'
import { LastOrder } from './answers.js'
import { OrderService } from './order.service.js'

const query = z.object({ country })

@ShopRoutes('orders/last')
export class ShopLastOrderController {
  constructor(
    private readonly orders: OrderService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: LastOrder,
    description:
      'The number of the last order of this browser in this country, for one day, and nothing else of it. For a page that was ' +
      'loaded again before it could show the answer of a purchase.',
  })
  async one(
    @Query({ schema: query }) { country }: z.infer<typeof query>,
    @Req() { headers }: { headers: { cookie?: string } },
  ): Promise<LastOrder> {
    const cookie = cookieIn(headers.cookie, this.config.SHOP_URL)
    return { number: cookie === null ? null : await this.orders.lastNumber(cookie, country, new Date()) }
  }
}
