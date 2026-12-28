import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { ShopAddresses } from './answers.js'
import { CatalogueService } from './catalogue.service.js'

@Controller('shop/addresses')
export class ShopAddressesController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: ShopAddresses, description: 'Every address that search engines may read, in one answer.' })
  list(): Promise<ShopAddresses> {
    return this.catalogue.shopAddresses(new Date())
  }
}
