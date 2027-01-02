import { Get, NotFoundException, Param, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country, language, page } from '../../check-values.js'
import { ShopRoutes } from '../../shops/routes.js'
import { ShopCollection } from './shop-collection.js'
import { ShopCollectionsService } from './shop-collections.service.js'

const query = z.object({ country, language, ...page })

@ShopRoutes('collections')
export class ShopCollectionsController {
  constructor(private readonly collections: ShopCollectionsService) {}

  @Get(':address')
  @ApiOkResponse({ type: ShopCollection, description: 'The collection, with a page of what it shows in the country.' })
  async one(
    @Param('address') address: string,
    @Query({ schema: query }) { country, language, page, size }: z.infer<typeof query>,
  ): Promise<ShopCollection> {
    const collection = await this.collections.collection(address, country, language, page, size, new Date())
    if (!collection) throw new NotFoundException('No collection has this address.')
    return collection
  }
}
