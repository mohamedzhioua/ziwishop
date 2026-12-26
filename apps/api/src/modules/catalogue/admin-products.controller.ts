import { Controller, Get, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { page } from '../../check-values.js'
import { AdminProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'

const listQuery = z.object(page)

@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: AdminProductList, description: 'Every product, also one without a price.' })
  list(@Query({ schema: listQuery }) { page, size }: z.infer<typeof listQuery>): Promise<AdminProductList> {
    return this.catalogue.adminList(page, size, new Date())
  }
}
