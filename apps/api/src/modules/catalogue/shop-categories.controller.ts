import { Get, NotFoundException, Param, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country, language, page } from '../../check-values.js'
import { ShopRoutes } from '../../shops/routes.js'
import { ShopCategoriesService } from './shop-categories.service.js'
import { ShopCategory } from './shop-category.js'

const query = z.object({ country, language, ...page })

@ShopRoutes('categories')
export class ShopCategoriesController {
  constructor(private readonly categories: ShopCategoriesService) {}

  @Get(':address')
  @ApiOkResponse({ type: ShopCategory, description: 'The category, with a page of what it shows in the country.' })
  async one(
    @Param('address') address: string,
    @Query({ schema: query }) { country, language, page, size }: z.infer<typeof query>,
  ): Promise<ShopCategory> {
    const category = await this.categories.category(address, country, language, page, size, new Date())
    if (!category) throw new NotFoundException('No category has this address.')
    return category
  }
}
