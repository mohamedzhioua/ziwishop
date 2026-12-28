import { Body, Controller, Get, NotFoundException, Param, Post, Put, Query } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, oneForEach, page, price, textOrNone, version } from '../../check-values.js'
import { CURRENCIES } from '../../currencies.js'
import { AdminProduct, AdminProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'
import { sentPictures } from './colour-pictures.js'
import { factsBody, modelBody } from './facts.js'
import { areInEachLanguage, nameText } from './names.js'
import { variantCode } from './variant-code.js'

const listQuery = z.object(page)
const oneProduct = z.object({ id: z.uuid() })

const productText = nameText.safeExtend({ description: textOrNone(5_000) })
const prices = z.array(price).refine(oneForEach('currency', CURRENCIES), code('not-valid'))

/** A new variant is for sale when nothing else is said. One that is stored says it: what is left out was forgotten. */
const variant = z
  .object({ id: z.uuid().optional(), sizeId: z.uuid(), code: variantCode, prices, forSale: z.boolean().optional() })
  .refine(({ id, forSale }) => !id || forSale !== undefined, { ...code('missing'), path: ['forSale'] })
  .transform(({ forSale = true, ...variant }) => ({ ...variant, forSale }))

// More than any shop has. The prices of a save go to PostgreSQL in one statement, and it takes 65,535 values at a time: four
// for each price, three prices for each variant.
const MOST_COLOURS = 50
const MOST_VARIANTS = 100

const colour = z.object({
  id: z.uuid().optional(),
  texts: z.array(nameText).refine(areInEachLanguage, code('not-valid')),
  model: modelBody.optional(),
  variants: z.array(variant).max(MOST_VARIANTS, code('too-long')),
  // Only for a colour that has none. Left out of any other one, they were forgotten (409).
  pictures: sentPictures.optional(),
})
const texts = z.array(productText).refine(areInEachLanguage, code('not-valid'))
const newProduct = z.object({ texts })
const openedProduct = z.object({ version })
const savedProduct = z.object({
  version,
  texts,
  colours: z.array(colour).max(MOST_COLOURS, code('too-long')),
  // These only for a product without any. Left out of the save of another one, they were forgotten (409). So is a model.
  categories: z.array(z.uuid()).optional(),
  facts: factsBody.optional(),
  sizeGuideId: z.uuid().nullable().optional(),
})

@Controller('admin/products')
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
