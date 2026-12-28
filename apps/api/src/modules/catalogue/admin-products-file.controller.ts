import { Controller, Get, Query, StreamableFile } from '@nestjs/common'
import { ApiOkResponse, ApiProduces } from '@nestjs/swagger'
import { z } from 'zod'
import { language } from '../../check-values.js'
import { ProductsFileService } from './products-file.service.js'

const fileQuery = z.object({ language })

@Controller('admin/products')
export class AdminProductsFileController {
  constructor(private readonly products: ProductsFileService) {}

  @Get('file')
  @ApiProduces('text/csv')
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
    description:
      'All products for a spreadsheet: a CSV file in UTF-8 with one row for each variant. The language is that of the ' +
      'admin. It decides how the cells are parted and how a price is written; the texts are there in every language.',
  })
  download(@Query({ schema: fileQuery }) { language }: z.infer<typeof fileQuery>): StreamableFile {
    return new StreamableFile(this.products.file(language, new Date()), { type: 'text/csv; charset=utf-8' })
  }
}
