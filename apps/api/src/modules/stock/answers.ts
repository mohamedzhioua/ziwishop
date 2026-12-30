import { ApiProperty } from '@nestjs/swagger'

/** Why pieces came or went. `imported` is the number that a file with products gives. */
const STOCK_REASONS = ['received', 'damaged', 'counted', 'imported'] as const
export type StockReason = (typeof STOCK_REASONS)[number]

export class StockLine {
  @ApiProperty({ type: String, format: 'uuid' })
  variantId!: string

  @ApiProperty({ type: 'integer', example: 5, description: 'How many pieces of it are there. 0: none.' })
  pieces!: number

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'How many of these pieces are promised to a checkout or an order. The others are free.',
  })
  promised!: number

  @ApiProperty({
    type: 'integer',
    example: 2,
    description: 'With fewer free pieces than this, the variant is low. 0: it never is.',
  })
  lowLevel!: number
}

export class StockLines {
  @ApiProperty({ type: [StockLine] })
  lines!: StockLine[]
}

export class StockHistoryLine {
  @ApiProperty({ type: String, format: 'date-time' })
  moment!: Date

  @ApiProperty({ enum: STOCK_REASONS, enumName: 'StockReason' })
  reason!: StockReason

  @ApiProperty({ type: 'integer', example: -2, description: 'How many more, or with a minus how many fewer. Never 0.' })
  change!: number

  @ApiProperty({ type: 'integer', example: 3, description: 'How many pieces there were after it.' })
  piecesAfter!: number
}

export class StockHistory {
  @ApiProperty({ type: 'integer', example: 1 })
  page!: number

  @ApiProperty({ type: 'integer', example: 24, description: 'The most lines on a page.' })
  size!: number

  @ApiProperty({ type: 'integer', example: 60, description: 'The lines on all pages together.' })
  total!: number

  @ApiProperty({ type: [StockHistoryLine], description: 'The newest first.' })
  lines!: StockHistoryLine[]
}
