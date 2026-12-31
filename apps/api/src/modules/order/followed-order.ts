import { ApiProperty } from '@nestjs/swagger'
import { COUNTRIES, type Country } from '../../countries.js'
import { LANGUAGES, type Language } from '../../languages.js'
import { OrderLine } from './answers.js'
import { OrderCosts, OrderReturnRule, PAYMENT_STATES, type PaymentState } from './staff-answers.js'

/** How an order stands, for its buyer. The words are those of the tabs of staff. */
const FOLLOWED_STATES = ['to-confirm', 'to-send', 'cancelled'] as const
export type FollowedState = (typeof FOLLOWED_STATES)[number]

/**
 * What a buyer without an account reads of their order. Whoever knows the number and the e-mail address gets it, and that need not
 * be the buyer: so of the address it has the town alone (the README of this module says why).
 */
export class FollowedOrder {
  @ApiProperty({ type: String, example: 'K7MP-3XQ9', description: 'The number for people, as it is kept.' })
  number!: string

  @ApiProperty({ type: String, format: 'date-time' })
  orderedAt!: Date

  @ApiProperty({
    enum: Object.keys(COUNTRIES),
    description: 'Where it was bought, and where the parcel goes. It need not be the country of the page.',
  })
  country!: Country

  @ApiProperty({
    enum: LANGUAGES,
    enumName: 'Language',
    description: 'The language of the purchase, and so of the names in `lines`. It need not be that of the page.',
  })
  language!: Language

  @ApiProperty({
    enum: FOLLOWED_STATES,
    enumName: 'FollowedState',
    description:
      '`to-confirm`: we call the buyer before anything is sent. `to-send`: it needs no call, or had it. `cancelled`: ' +
      'nothing is sent. It never says why.',
  })
  state!: FollowedState

  @ApiProperty({ enum: PAYMENT_STATES, enumName: 'PaymentState' })
  paymentState!: PaymentState

  @ApiProperty({ type: [OrderLine], description: 'With the names and prices of that moment, in the order of the bag.' })
  lines!: OrderLine[]

  @ApiProperty({ type: OrderCosts })
  costs!: OrderCosts

  @ApiProperty({
    type: OrderReturnRule,
    nullable: true,
    description: 'What the buyer was told about a return. Null: nothing.',
  })
  returnRule!: OrderReturnRule | null

  @ApiProperty({
    type: String,
    example: 'Exempleville',
    description: 'Where the parcel goes: the town alone. The whole address stands in the e-mail of the order.',
  })
  town!: string
}
