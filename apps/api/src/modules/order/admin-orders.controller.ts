import { Body, Get, Header, HttpCode, NotFoundException, Param, Post, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { missingOr, page, text } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { ordersToActOn } from './orders-to-act-on.js'
import { AdminOrder, AdminOrderList, CANCEL_REASONS, ORDER_TABS, OrdersActedOn } from './staff-answers.js'
import { StaffOrdersService } from './staff-orders.service.js'

const list = z.object({
  tab: z.enum(ORDER_TABS, missingOr('unknown')).default('all'),
  ...page,
  // The rows compare it with what PostgreSQL answers, and that has small letters.
  variant: z.uuid(missingOr('not-valid')).toLowerCase().optional(),
  number: text(100).optional(),
  mail: z.enum(['given-up'], missingOr('unknown')).optional(),
})
const oneOrder = z.object({ id: z.uuid() })
const cancelled = ordersToActOn.extend({ reason: z.enum(CANCEL_REASONS, missingOr('unknown')) })

/** For staff. Nobody signs in until plan 07, and these answers name people: so until then they stay on one machine. */
@AdminRoutes('orders')
export class AdminOrdersController {
  constructor(private readonly orders: StaffOrdersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: AdminOrderList,
    description:
      'One tab of the orders. `variant` leaves those that still hold pieces of this variant: a count that is refused with ' +
      '`promised` leads to them, and the answer says which variant it is. `number` leaves the one with this number, however it is typed: capitals, spaces and the ' +
      'small line do not count. `mail=given-up` leaves those whose buyer did not get an e-mail, while nobody has called or ' +
      'written a note since. The counts are those of what is left.',
  })
  list(@Query({ schema: list }) asked: z.infer<typeof list>): Promise<AdminOrderList> {
    return this.orders.list(asked, new Date())
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: AdminOrder,
    description: 'One order, from its own copy alone, and what staff can do with it now.',
  })
  async one(@Param({ schema: oneOrder }) { id }: z.infer<typeof oneOrder>): Promise<AdminOrder> {
    const order = await this.orders.one(id, new Date())
    if (order === null) throw new NotFoundException('No order has this id.')
    return order
  }

  @Post('confirm')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: OrdersActedOn,
    description:
      'Somebody called, and the buyer wants the order. Each order for itself: `refused` names those it was not done to.',
  })
  confirm(@Body({ schema: ordersToActOn }) { orders }: z.infer<typeof ordersToActOn>): Promise<OrdersActedOn> {
    return this.orders.confirm(orders, new Date())
  }

  @Post('cancel')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: OrdersActedOn,
    description:
      'The order is not sent any more, and its pieces are free again. It keeps its number, its states and this reason. Each ' +
      'order for itself: `refused` names those it was not done to.',
  })
  cancel(@Body({ schema: cancelled }) { orders, reason }: z.infer<typeof cancelled>): Promise<OrdersActedOn> {
    return this.orders.cancel(orders, reason, new Date())
  }
}
