import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  StreamableFile,
  UnsupportedMediaTypeException,
} from '@nestjs/common'
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces } from '@nestjs/swagger'
import { z } from 'zod'
import { code, language, missingOr, PRODUCTS_FILE_TYPE } from '../../check-values.js'
import { ProductsFileService } from './products-file.service.js'
import { ProductsImport } from './products-import-answers.js'
import { ProductsImportService } from './products-import.service.js'

const fileQuery = z.object({ language })
const saveQuery = z.object({ seen: z.string(missingOr('not-valid')).regex(/^[0-9a-f]{64}$/, code('not-valid')) })

interface Request {
  socket: { destroyed: boolean }
}

const ApiProductsFile = () =>
  ApiBody({ schema: { type: 'string', format: 'binary' }, description: 'The file itself, in UTF-8: at most 20 MB.' })

@Controller('admin/products')
export class AdminProductsFileController {
  constructor(
    private readonly products: ProductsFileService,
    private readonly imports: ProductsImportService,
  ) {}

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

  // Two routes and not a parameter: whoever forgets something has only looked.
  @Post('file/look')
  @HttpCode(200)
  @ApiConsumes(PRODUCTS_FILE_TYPE)
  @ApiProductsFile()
  @ApiOkResponse({
    type: ProductsImport,
    description:
      'What this file would change, and every fault in it. Nothing is saved. While another file is read: 503.',
  })
  look(@Body() sent: unknown, @Req() { socket }: Request): Promise<ProductsImport> {
    return this.imports.look(bytesOf(sent), new Date(), () => !socket.destroyed)
  }

  @Post('file')
  @HttpCode(200)
  @ApiConsumes(PRODUCTS_FILE_TYPE)
  @ApiProductsFile()
  @ApiOkResponse({
    type: ProductsImport,
    description:
      'What this file has changed: all of it. With one fault, or when `seen` is not so any more, nothing is saved (409).',
  })
  save(
    @Query({ schema: saveQuery }) { seen }: z.infer<typeof saveQuery>,
    @Body() sent: unknown,
    @Req() { socket }: Request,
  ): Promise<ProductsImport> {
    return this.imports.save(bytesOf(sent), seen, new Date(), () => !socket.destroyed)
  }
}

function bytesOf(sent: unknown): Buffer {
  if (!Buffer.isBuffer(sent)) throw new UnsupportedMediaTypeException()
  return sent
}
