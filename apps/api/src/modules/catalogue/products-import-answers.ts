import { ApiProperty } from '@nestjs/swagger'
import { WrongField } from '../../problem-details.js'

/** What a file with products changes, or would change. */
export class ProductsImport {
  @ApiProperty({ type: 'integer', example: 2 })
  newProducts!: number

  @ApiProperty({ type: 'integer', example: 12, description: 'Those of the new products count too.' })
  newVariants!: number

  @ApiProperty({
    type: 'integer',
    example: 40,
    description: 'Products that were there and get another value, a new variant or another number of pieces.',
  })
  changedProducts!: number

  @ApiProperty({
    type: 'integer',
    example: 75,
    description:
      'Prices that would be other ones than now, each of one size in one currency. The first price in a currency counts too, ' +
      'the prices of a new variant do not.',
  })
  changedPrices!: number

  @ApiProperty({
    type: [WrongField],
    description:
      'Every fault. The field is a JSON Pointer to the row, as a spreadsheet counts it, and the column: `/4/price_GBP`. The ' +
      'head is row 1. `/variants/COAT-S/price_GBP` is a variant that no row names. With one fault nothing can be saved.',
  })
  wrong!: WrongField[]

  @ApiProperty({
    type: String,
    description: 'Stands for this file and for the products that it names as they are now. A save sends it back.',
  })
  seen!: string
}
