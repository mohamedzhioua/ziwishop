import { ApiProperty } from '@nestjs/swagger'
import { Money } from '../pricing/money.js'

export class OrderLine {
  @ApiProperty({ type: String, example: 'Merino crew-neck' })
  name!: string

  @ApiProperty({ type: String, example: 'Navy' })
  colour!: string

  @ApiProperty({ type: String, example: 'M' })
  size!: string

  @ApiProperty({ type: 'integer', example: 2 })
  pieces!: number

  @ApiProperty({ type: Money, description: 'Of one piece.' })
  price!: Money
}

/** What the buyer of an order reads of it. No name and no address: the same key gets it again. */
export class Order {
  @ApiProperty({ type: String, example: 'K7MP-3XQ9', description: 'The number for people.' })
  number!: string

  @ApiProperty({
    type: [OrderLine],
    description:
      'What was bought, in the order of the bag, with the names and prices of that moment, in the language of the purchase.',
  })
  lines!: OrderLine[]

  @ApiProperty({ type: Money, description: 'What all of it costs, with its delivery. It can be more than any price.' })
  total!: Money
}

export class LastOrder {
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'K7MP-3XQ9',
    description: 'The number for people. Null: this browser has ordered nothing in this country for a day.',
  })
  number!: string | null
}
