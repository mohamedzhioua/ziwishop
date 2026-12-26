import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { language, page } from '../../check-values.js'
import { ShopProduct, ShopProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'

const listQuery = z.object({ language, ...page })
const productQuery = z.object({ language })

@Controller('shop/products')
export class ShopProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: ShopProductList, description: 'The products that have a price today.' })
  list(@Query({ schema: listQuery }) { language, page, size }: z.infer<typeof listQuery>): Promise<ShopProductList> {
    return this.catalogue.shopList(language, page, size, new Date())
  }

  @Get(':address')
  @ApiOkResponse({ type: ShopProduct, description: 'The product, in the colour that has this address.' })
  async one(
    @Param('address') address: string,
    @Query({ schema: productQuery }) { language }: z.infer<typeof productQuery>,
  ): Promise<ShopProduct> {
    const product = await this.catalogue.shopProduct(address, language, new Date())
    if (!product) throw new NotFoundException('No colour of a product that is sold has this address.')
    return product
  }
}
