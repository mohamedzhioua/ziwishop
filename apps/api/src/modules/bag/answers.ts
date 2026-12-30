import { ApiProperty } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'
import { ShopPicture } from '../catalogue/shop-picture.js'
import { Money } from '../pricing/money.js'

/** Why a line cannot be bought as it stands. */
const BAG_PROBLEMS = ['not-sold', 'sold-out', 'not-enough'] as const
export type BagProblem = (typeof BAG_PROBLEMS)[number]

export class BagLine {
  @ApiProperty({
    type: String,
    example: 'CREW-NAVY-M',
    description: 'The code of the variant. A bag has one line for it.',
  })
  code!: string

  @ApiProperty({ type: String, example: 'Merino crew-neck' })
  name!: string

  @ApiProperty({ type: String, example: 'Navy' })
  colour!: string

  @ApiProperty({ type: String, example: 'M' })
  size!: string

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'merino-crew-neck-navy',
    description: 'The address of its colour. Null: the shop of this country does not show it any more.',
  })
  address!: string | null

  @ApiProperty({ type: ShopPicture, nullable: true, description: 'The first one of its colour.' })
  picture!: ShopPicture | null

  @ApiProperty({ type: 'integer', example: 2, description: 'From 1 to 10.' })
  pieces!: number

  @ApiProperty({ type: Money, nullable: true, description: 'Of one piece, now. Null: it is not sold here any more.' })
  price!: Money | null

  @ApiProperty({
    enum: BAG_PROBLEMS,
    enumName: 'BagProblem',
    nullable: true,
    description:
      'Why this line cannot be bought and is not counted. `not-sold`: the shop of this country does not sell it any more. ' +
      '`sold-out`: no piece is free. `not-enough`: some are free, but fewer than these. Null: it can be bought.',
  })
  problem!: BagProblem | null
}

export class Bag {
  @ApiProperty({ type: [BagLine], description: 'In the order in which they were put in.' })
  lines!: BagLine[]

  @ApiProperty({ type: 'integer', example: 3, description: 'All pieces of the lines without a problem.' })
  pieces!: number

  @ApiProperty({ type: Money, description: 'What those pieces cost together, without the delivery.' })
  subtotal!: Money

  @ApiProperty({
    enum: LANGUAGES,
    enumName: 'Language',
    description: 'The language whose text must always be there.',
  })
  mainLanguage!: Language

  @ApiProperty({
    type: [String],
    example: ['/lines/0/name'],
    description: 'The paths of the texts that are missing in the language asked for. They came from the main language.',
  })
  inMainLanguage!: string[]
}
