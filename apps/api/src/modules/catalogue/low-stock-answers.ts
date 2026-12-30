import { ApiProperty } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'
import { StockLine } from '../stock/answers.js'
import { ColourText } from './answers.js'

/** A variant with its numbers and with what names it. */
export class LowStockVariant extends StockLine {
  @ApiProperty({ type: String, format: 'uuid' })
  productId!: string

  @ApiProperty({ type: [ColourText], description: 'The name of its product, one for each language.' })
  productTexts!: ColourText[]

  @ApiProperty({ type: [ColourText], description: 'The name of its colour, one for each language.' })
  colourTexts!: ColourText[]

  @ApiProperty({ type: String, example: 'M' })
  size!: string

  @ApiProperty({ type: String, example: 'CREW-NAVY-M' })
  code!: string
}

export class LowStockList {
  @ApiProperty({ type: 'integer', example: 1 })
  page!: number

  @ApiProperty({ type: 'integer', example: 24, description: 'The most variants on a page.' })
  size!: number

  @ApiProperty({ type: 'integer', example: 60, description: 'The variants on all pages together. 0: nothing is low.' })
  total!: number

  @ApiProperty({ enum: LANGUAGES, enumName: 'Language', description: 'The language whose name must always be there.' })
  mainLanguage!: Language

  @ApiProperty({ type: [LowStockVariant], description: 'The fewest free pieces first.' })
  variants!: LowStockVariant[]
}
