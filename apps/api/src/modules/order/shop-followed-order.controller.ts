import { Body, Header, HttpCode, Inject, NotFoundException, Post, Req } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { cookieIn } from '../../bag-cookie.js'
import { emailAddress, text } from '../../check-values.js'
import { CONFIG, type Config } from '../../config.js'
import { ShopRoutes } from '../../shops/routes.js'
import { FollowOrderService } from './follow-order.service.js'
import { FollowedOrder } from './followed-order.js'

/** Longer than any number, however it is typed. */
const both = z.object({ number: text(100), email: emailAddress })

@ShopRoutes('orders/follow')
export class ShopFollowedOrderController {
  constructor(
    private readonly orders: FollowOrderService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // A question, and still a `POST`: only a body keeps both out of every address, and so out of histories and logs.
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: FollowedOrder,
    description:
      'The order with this number and the e-mail address of its purchase, for a buyer without an account. Capitals do not ' +
      'count in either, nor do spaces and the small line in the number. When one of them is wrong it is a 404, the same for ' +
      'both. After five wrong tries for a number within 15 minutes the next one is refused (429) with ' +
      '`/problems/too-many-tries`, also when it is right: `until` says when to try again. The browser that bought the order ' +
      'does not have to wait, for 30 days. Any other one waits for as long as somebody goes on trying. Put neither value into ' +
      'an address.',
  })
  async one(
    @Body({ schema: both }) sent: z.infer<typeof both>,
    @Req() { headers }: { headers: { cookie?: string } },
  ): Promise<FollowedOrder> {
    const order = await this.orders.follow(sent, cookieIn(headers.cookie, this.config.SHOP_URL), new Date())
    if (order === null) throw new NotFoundException('No order has this number and this e-mail address.')
    return order
  }
}
