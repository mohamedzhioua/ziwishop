import { Get, NotFoundException, Param, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country, language, page } from '../../check-values.js'
import { ShopRoutes } from '../../shops/routes.js'
import { ShopProduct, ShopProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'

const listQuery = z.object({ country, language, ...page })
const productQuery = z.object({ country, language })

@ShopRoutes('products')
export class ShopProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: ShopProductList, description: 'The products in the shop of the country.' })
  list(
    @Query({ schema: listQuery }) { country, language, page, size }: z.infer<typeof listQuery>,
  ): Promise<ShopProductList> {
    return this.catalogue.shopList(country, language, page, size, new Date())
  }

  @Get(':address')
  @ApiOkResponse({ type: ShopProduct, description: 'The product, in the colour that has this address.' })
  async one(
    @Param('address') address: string,
    @Query({ schema: productQuery }) { country, language }: z.infer<typeof productQuery>,
  ): Promise<ShopProduct> {
    const product = await this.catalogue.shopProduct(address, country, language, new Date())
    if (!product) throw new NotFoundException('No colour of a product that is sold has this address.')
    return product
  }
}
