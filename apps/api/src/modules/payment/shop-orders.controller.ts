import { Body, Controller, Header, HttpCode, Inject, Post, Query, Req } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { cookieIn } from '../../bag-cookie.js'
import { country, language, missingOr, text } from '../../check-values.js'
import { CONFIG, type Config } from '../../config.js'
import { WAYS_TO_PAY } from '../../countries.js'
import { Order } from '../order/answers.js'
import { UnknownKey } from '../order/order.service.js'
import { PaymentService } from './payment.service.js'

const query = z.object({ country, language })
const purchase = z.object({
  key: z.uuid(missingOr('not-valid')),
  /** Longer than any mark. Another one than that of now is refused all the same. */
  seen: text(100),
  wayToPay: z.enum(WAYS_TO_PAY, missingOr('unknown')),
})

@Controller('shop/orders')
export class ShopOrdersController {
  constructor(
    private readonly payments: PaymentService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // 200 and not 201: the same key a second time makes nothing.
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: Order,
    description:
      'The order that was made of the bag. `key` and `seen` come from its checkout, and the key counts only with the cookie ' +
      'of that bag. The same key again gives the same order: after no answer, or a 503, send it again. It is refused (409) at ' +
      '`/seen` (`changed`) when the bag, a price, the delivery or the rule for a return is not what the buyer saw: open the ' +
      'checkout again and show it. At ' +
      '`/lines/0/pieces` (`not-enough`) when somebody else has that piece by now, and at `/lines/0/code` (`unknown`) when ' +
      'it is not sold in this country any more: these are the lines of the bag. At `/wayToPay` (`unknown`) when one cannot ' +
      'pay so in this country, and at `/key` (`unknown`) when this browser has no such bag and no such order. Where nobody has ' +
      'said yet what the country asks for a delivery and a return, it is refused with `/problems/no-checkout`.',
  })
  async buy(
    @Query({ schema: query }) asked: z.infer<typeof query>,
    @Body({ schema: purchase }) sent: z.infer<typeof purchase>,
    @Req() { headers }: { headers: { cookie?: string } },
  ): Promise<Order> {
    const cookie = cookieIn(headers.cookie, this.config.SHOP_URL)
    if (cookie === null) throw new UnknownKey()
    return await this.payments.buy({ ...asked, ...sent, cookie }, new Date())
  }
}
