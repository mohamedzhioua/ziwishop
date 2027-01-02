import { Body, Header, HttpCode, Post } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import type { z } from 'zod'
import { AdminRoutes } from '../../shops/routes.js'
import { ordersToActOn } from '../order/orders-to-act-on.js'
import { OrdersActedOn } from '../order/staff-answers.js'
import { PaymentService } from './payment.service.js'

/** The two acts on an order that are about its money. They stand beside those of the module `order`. */
@AdminRoutes('orders')
export class AdminPaymentsController {
  constructor(private readonly payments: PaymentService) {}

  @Post('money-received')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: OrdersActedOn,
    description:
      'The money came, in cash. It moves no delivery. Each order for itself: `refused` names those it was not done to.',
  })
  received(@Body({ schema: ordersToActOn }) { orders }: z.infer<typeof ordersToActOn>): Promise<OrdersActedOn> {
    return this.payments.received(orders, new Date())
  }

  @Post('money-taken-back')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: OrdersActedOn,
    description:
      'That the money came was a mistake. Both lines stay in the history. Each order for itself: `refused` names those it was ' +
      'not done to.',
  })
  takenBack(@Body({ schema: ordersToActOn }) { orders }: z.infer<typeof ordersToActOn>): Promise<OrdersActedOn> {
    return this.payments.takenBack(orders, new Date())
  }
}
