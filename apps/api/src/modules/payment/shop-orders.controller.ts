import { Body, Header, HttpCode, Inject, Post, Query, Req } from '@nestjs/common'
import { ApiBody, ApiOkResponse, type ApiBodyOptions } from '@nestjs/swagger'
import { z } from 'zod'
import { cookieIn } from '../../bag-cookie.js'
import {
  checkedBody,
  code,
  country,
  emailAddress,
  language,
  line,
  lineOrNone,
  missingOr,
  phoneNumber,
  text,
} from '../../check-values.js'
import { CONFIG, type Config } from '../../config.js'
import { COUNTRIES, WAYS_TO_PAY, type AddressNeed } from '../../countries.js'
import { ShopRoutes } from '../../shops/routes.js'
import { Order } from '../order/answers.js'
import { UnknownKey } from '../order/order.service.js'
import { PaymentService } from './payment.service.js'

const query = z.object({ country, language })

const ONLY_WHERE = 'It may be null where `addressNeeds` of the checkout does not name it.'
/** What a purchase brings where an address needs all of `needs`. Whether the place exists, nobody checks. */
const purchaseWith = (needs: readonly AddressNeed[]) => {
  const whereNeeded = (field: AddressNeed, orNone: typeof phoneNumber) =>
    orNone.refine((typed) => typed !== null || !needs.includes(field), code('missing'))
  return z.object({
    key: z.uuid(missingOr('not-valid')),
    /** Longer than any mark. Another one than that of now is refused all the same. */
    seen: text(100),
    wayToPay: z.enum(WAYS_TO_PAY, missingOr('unknown')),
    email: emailAddress,
    name: line(100),
    phone: whereNeeded('phone', phoneNumber).describe(ONLY_WHERE),
    addressLine1: line(100),
    addressLine2: lineOrNone(100),
    postcode: whereNeeded('postcode', lineOrNone(12)).describe(ONLY_WHERE),
    town: line(100),
  })
}
/** For the contract, which knows one body for all countries. */
const BODY = { schema: z.toJSONSchema(purchaseWith([]), { target: 'openapi-3.0', io: 'input' }) } as ApiBodyOptions

@ShopRoutes('orders')
export class ShopOrdersController {
  constructor(
    private readonly payments: PaymentService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // 200 and not 201: the same key a second time makes nothing.
  @Post()
  @HttpCode(200)
  @ApiBody(BODY)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: Order,
    description:
      'The order that was made of the bag. `key` and `seen` come from its checkout, and the key counts only with the cookie ' +
      'of that bag. The same key again gives the same order: after no answer, or a 503, send it again. With another contact or ' +
      'address it is refused with `/problems/already-ordered`, which names the number: the order is there, and the first ones ' +
      'hold. It is refused (409) at ' +
      '`/seen` (`changed`) when the bag, a price, the delivery or the rule for a return is not what the buyer saw: open the ' +
      'checkout again and show it. At ' +
      '`/lines/0/pieces` (`not-enough`) when somebody else has that piece by now, and at `/lines/0/code` (`unknown`) when ' +
      'it is not sold in this country any more: these are the lines of the bag. At `/wayToPay` (`unknown`) when one cannot ' +
      'pay so in this country, and at `/key` (`unknown`) when this browser has no such bag and no such order. Where nobody has ' +
      'said yet what the country asks for a delivery and a return, it is refused with `/problems/no-checkout`.',
  })
  async buy(
    @Query({ schema: query }) asked: z.infer<typeof query>,
    @Body() body: unknown,
    @Req() { headers }: { headers: { cookie?: string } },
  ): Promise<Order> {
    const sent = await checkedBody(purchaseWith(COUNTRIES[asked.country].addressNeeds), body)
    const { key, seen, wayToPay, ...address } = sent
    const cookie = cookieIn(headers.cookie, this.config.SHOP_URL)
    if (cookie === null) throw new UnknownKey()
    return await this.payments.buy({ ...asked, key, seen, wayToPay, address, cookie }, new Date())
  }
}
