import { Get, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { page } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { LowStockList } from './low-stock-answers.js'
import { LowStockService } from './low-stock.service.js'

const listQuery = z.object(page)

@AdminRoutes('low-stock')
export class AdminLowStockController {
  constructor(private readonly lowStock: LowStockService) {}

  @Get()
  @ApiOkResponse({
    type: LowStockList,
    description:
      'Every variant with fewer free pieces than its low level, the sold-out ones first. One that is no longer sold, or of a ' +
      'product that is not in the shop, is not on it.',
  })
  list(@Query({ schema: listQuery }) { page, size }: z.infer<typeof listQuery>): Promise<LowStockList> {
    return this.lowStock.list(page, size)
  }
}
