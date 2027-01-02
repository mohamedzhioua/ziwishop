import { Get, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country, language, page } from '../../check-values.js'
import { ShopRoutes } from '../../shops/routes.js'
import { ShopProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'

const query = z.object({ country, language, ...page })

@ShopRoutes('new')
export class ShopNewController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: ShopProductList, description: 'What is new in the shop of the country. It may be nothing.' })
  list(@Query({ schema: query }) { country, language, page, size }: z.infer<typeof query>): Promise<ShopProductList> {
    return this.catalogue.newList(country, language, page, size, new Date())
  }
}
