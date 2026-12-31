import { ApiProperty } from '@nestjs/swagger'
import { ADDRESS_NEEDS, type AddressNeed } from '../../countries.js'
import { LANGUAGES, type Language } from '../../languages.js'
import { CHECKOUT_BLOCKS, type CheckoutBlock } from '../../problem-details.js'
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
      '`sold-out`: no piece is free. `not-enough`: some are free, but fewer than these. Null: it can be bought. What this ' +
      'bag has promised in its own checkout is free for it.',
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
    type: Money,
    nullable: true,
    description:
      'What it costs to send those pieces: 0 from the amount on that this country sets. Null: there is nothing to send, or ' +
      'nobody has set the delivery of this country yet.',
  })
  delivery!: Money | null

  @ApiProperty({
    type: Money,
    nullable: true,
    description: 'Those pieces with their delivery. Null when that is null.',
  })
  total!: Money | null

  @ApiProperty({
    enum: CHECKOUT_BLOCKS,
    enumName: 'CheckoutBlock',
    isArray: true,
    description:
      'Why nobody can buy in this country yet, whatever is in the bag. Empty: one can. It is empty for an empty bag too, ' +
      'which has no checkout anywhere.',
  })
  noCheckout!: CheckoutBlock[]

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

export class Checkout {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description:
      'The key of the purchase. It counts only together with the cookie of this bag. Put it into no address.',
  })
  key!: string

  @ApiProperty({
    type: String,
    description:
      'The mark of what the buyer sees: each variant with its number and its price, the delivery, the total, and ' +
      'the days and the fee of a return. All of them stand in this answer. The purchase sends it back.',
  })
  seen!: string

  @ApiProperty({
    type: String,
    format: 'date-time',
    description:
      'Until then every piece is held for this bag. It is the same one however often the checkout is opened. A change of the ' +
      'bag gives the pieces up, and the next opening holds them until this same end.',
  })
  ends!: Date

  @ApiProperty({ type: 'integer', example: 30, description: 'So many days the buyer has to send something back.' })
  returnDays!: number

  @ApiProperty({ type: Money, description: 'What a return costs the buyer. 0: nothing.' })
  returnFee!: Money

  @ApiProperty({
    enum: ADDRESS_NEEDS,
    enumName: 'AddressNeed',
    isArray: true,
    description:
      'What the purchase must bring in this country, beside what it must bring in every one: `email`, `name`, `addressLine1` ' +
      'and `town`.',
  })
  addressNeeds!: readonly AddressNeed[]

  @ApiProperty({ type: Bag, description: 'What is held, with the prices that the mark stands for.' })
  bag!: Bag
}
