import { Body, Get, NotFoundException, Param, Post, Put, Query } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { page, version } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { AdminProduct, AdminProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'
import { newProduct, savedProduct } from './saved-product.js'

const listQuery = z.object(page)
const oneProduct = z.object({ id: z.uuid() })

const openedProduct = z.object({ version })

@AdminRoutes('products')
export class AdminProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: AdminProductList, description: 'Every product, also one that is not in the shop.' })
  list(@Query({ schema: listQuery }) { page, size }: z.infer<typeof listQuery>): Promise<AdminProductList> {
    return this.catalogue.adminList(page, size, new Date())
  }

  @Get(':id')
  @ApiOkResponse({
    type: AdminProduct,
    description: 'One product, with its texts and its colours in all three languages, and the sizes of each colour.',
  })
  async one(@Param({ schema: oneProduct }) { id }: z.infer<typeof oneProduct>): Promise<AdminProduct> {
    return found(await this.catalogue.adminProduct(id, new Date()))
  }

  @Post()
  @ApiCreatedResponse({ type: AdminProduct, description: 'The new product. It is not in the shop yet.' })
  add(@Body({ schema: newProduct }) { texts }: z.infer<typeof newProduct>): Promise<AdminProduct> {
    return this.catalogue.newProduct(texts, new Date())
  }

  @Put(':id')
  @ApiOkResponse({ type: AdminProduct, description: 'The product as it is now, with its new version.' })
  async save(
    @Param({ schema: oneProduct }) { id }: z.infer<typeof oneProduct>,
    @Body({ schema: savedProduct }) sent: z.infer<typeof savedProduct>,
  ): Promise<AdminProduct> {
    return found(await this.catalogue.saveProduct(id, sent, new Date()))
  }

  // Two actions beside the save. `PUT`, because the same one a second time changes nothing.
  @Put(':id/show')
  @ApiOkResponse({
    type: AdminProduct,
    description:
      'The product is in the shop. It is refused (409) with everything that is missing, or when it was saved since this version was opened.',
  })
  async show(
    @Param({ schema: oneProduct }) { id }: z.infer<typeof oneProduct>,
    @Body({ schema: openedProduct }) { version }: z.infer<typeof openedProduct>,
  ): Promise<AdminProduct> {
    return found(await this.catalogue.showProduct(id, version, new Date()))
  }

  @Put(':id/hide')
  @ApiOkResponse({ type: AdminProduct, description: 'The product is in no answer to the shop any more.' })
  async hide(@Param({ schema: oneProduct }) { id }: z.infer<typeof oneProduct>): Promise<AdminProduct> {
    return found(await this.catalogue.hideProduct(id, new Date()))
  }
}

function found(product: AdminProduct | null): AdminProduct {
  if (!product) throw new NotFoundException('No product has this id.')
  return product
}
