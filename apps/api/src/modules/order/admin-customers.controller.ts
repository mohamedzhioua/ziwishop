import { Body, Get, Header, HttpCode, NotFoundException, Param, Post, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { page, searchText } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { Customer, CustomerList } from './customer-answers.js'
import { CustomersService } from './customers.service.js'

const searched = z.object({ ...page, search: searchText })
const anOrder = z.object({ id: z.uuid().toLowerCase() })
const pageOfOrders = z.object(page)

/**
 * For staff, as the orders. An address of a request stands in logs and in the history of a browser, so none of these holds
 * a name or an e-mail address: what somebody looks for comes in a body, and a customer is found by one of their orders.
 */
@AdminRoutes('customers')
export class AdminCustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post('search')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: CustomerList,
    description:
      'One page of the customers. It changes nothing. `search` leaves those with this text in their e-mail address or in the ' +
      'name of one of their orders, whatever the capitals. Null: all of them.',
  })
  search(@Body({ schema: searched }) asked: z.infer<typeof searched>): Promise<CustomerList> {
    return this.customers.list(asked)
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: Customer,
    description:
      'The customer whose order has this id, with one page of all their orders. An order whose address was erased belongs to ' +
      'nobody, and is answered with 404.',
  })
  async one(
    @Param({ schema: anOrder }) { id }: z.infer<typeof anOrder>,
    @Query({ schema: pageOfOrders }) asked: z.infer<typeof pageOfOrders>,
  ): Promise<Customer> {
    const customer = await this.customers.one(id, asked, new Date())
    if (customer === null) throw new NotFoundException('No customer has an order with this id.')
    return customer
  }
}
