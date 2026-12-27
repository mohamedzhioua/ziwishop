import { Body, Controller, Get, NotFoundException, Param, Post, Put, Query } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, language, page, price, textOrNone, version } from '../../check-values.js'
import { LANGUAGES, MAIN_LANGUAGE, type Language } from '../../languages.js'
import { AdminProduct, AdminProductList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'
import { variantCode } from './variant-code.js'

const listQuery = z.object(page)
const oneProduct = z.object({ id: z.uuid() })

// The name of a product and of a colour. The main language must have one.
const colourText = z
  .object({
    language,
    // The address of a colour is made of the letters and digits of both names, so a name has one.
    name: textOrNone(200).refine((name) => !name || /[\p{L}\p{N}]/u.test(name), code('not-valid')),
  })
  .refine(({ language, name }) => language !== MAIN_LANGUAGE || name, { ...code('missing'), path: ['name'] })
const productText = colourText.safeExtend({ description: textOrNone(5_000) })

/** One entry for each language, in any order. One that is left out was forgotten: its texts are not thrown away. */
const areInEachLanguage = (texts: { language: Language }[]) =>
  texts.length === LANGUAGES.length && LANGUAGES.every((language) => texts.some((text) => text.language === language))

const variant = z.object({ id: z.uuid().optional(), sizeId: z.uuid(), code: variantCode, price })
const colour = z.object({
  id: z.uuid().optional(),
  texts: z.array(colourText).refine(areInEachLanguage, code('not-valid')),
  variants: z.array(variant),
})
const texts = z.array(productText).refine(areInEachLanguage, code('not-valid'))
const newProduct = z.object({ texts })
const savedProduct = z.object({ version, texts, colours: z.array(colour) })

@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: AdminProductList, description: 'Every product, also one without a price.' })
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
  @ApiCreatedResponse({ type: AdminProduct, description: 'The new product. The shop does not show it yet.' })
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
}

function found(product: AdminProduct | null): AdminProduct {
  if (!product) throw new NotFoundException('No product has this id.')
  return product
}
