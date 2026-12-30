import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { ShopAddresses } from './answers.js'
import { CatalogueService } from './catalogue.service.js'
import { ShopCategoriesService } from './shop-categories.service.js'
import { ShopCollectionsService } from './shop-collections.service.js'

@Controller('shop/addresses')
export class ShopAddressesController {
  /** The answer on its way. A search engine opens nine lists at once, and each of them asks for the same. */
  private running?: Promise<ShopAddresses>

  constructor(
    private readonly catalogue: CatalogueService,
    private readonly categories: ShopCategoriesService,
    private readonly collections: ShopCollectionsService,
  ) {}

  @Get()
  @ApiOkResponse({ type: ShopAddresses, description: 'Every address that search engines may read, in one answer.' })
  list(): Promise<ShopAddresses> {
    return (this.running ??= this.read().finally(() => (this.running = undefined)))
  }

  /** One after the other: each goes through the whole shop, and buyers need the same connections at the same time. */
  private async read(): Promise<ShopAddresses> {
    const now = new Date()
    const colours = await this.catalogue.shopAddresses(now)
    const newPages = await this.catalogue.newPages(now)
    const categories = await this.categories.addresses(now)
    const collections = await this.collections.addresses(now)
    return { colours, newPages, categories, collections }
  }
}
