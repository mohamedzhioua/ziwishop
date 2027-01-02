import { Get } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { shopHere } from '../../database/shop-pool.js'
import { ShopRoutes } from '../../shops/routes.js'
import { ShopAddresses } from './answers.js'
import { CatalogueService } from './catalogue.service.js'
import { ShopCategoriesService } from './shop-categories.service.js'
import { ShopCollectionsService } from './shop-collections.service.js'

@ShopRoutes('addresses')
export class ShopAddressesController {
  /** The answer on its way, for each shop. A search engine opens nine lists at once, and each of them asks for the same. */
  private readonly running = new Map<string, Promise<ShopAddresses>>()

  constructor(
    private readonly catalogue: CatalogueService,
    private readonly categories: ShopCategoriesService,
    private readonly collections: ShopCollectionsService,
  ) {}

  @Get()
  @ApiOkResponse({ type: ShopAddresses, description: 'Every address that search engines may read, in one answer.' })
  async list(): Promise<ShopAddresses> {
    const { address } = shopHere()
    const running = this.running.get(address) ?? this.read().finally(() => this.running.delete(address))
    this.running.set(address, running)
    return await running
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
