import { ApiProperty } from '@nestjs/swagger'
import { COUNTRIES, WAYS_TO_PAY, type Country, type WayToPay } from '../../countries.js'
import { CURRENCIES } from '../../currencies.js'
import { CHECKOUT_BLOCKS, type CheckoutBlock } from '../../problem-details.js'
import { Money } from './money.js'

const names = Object.keys(COUNTRIES)

/** What a country asks for a parcel, and for one that comes back. Staff type it. */
export class CountryRule {
  @ApiProperty({ type: Money, description: 'What the delivery of an order costs. 0: always nothing.' })
  delivery!: Money

  @ApiProperty({
    type: Money,
    nullable: true,
    description:
      'From this amount on the delivery costs nothing. It counts what the pieces cost together. 0: every delivery is free, ' +
      'whatever `delivery` says. Null: none ever is.',
  })
  freeFrom!: Money | null

  @ApiProperty({ type: 'integer', example: 30, description: 'So many days a buyer has to send something back.' })
  returnDays!: number

  @ApiProperty({ type: Money, description: 'What a return costs the buyer. 0: nothing.' })
  returnFee!: Money
}

/** What a delivery costs in a country, for a buyer who has nothing in the bag yet. */
export class CountryDelivery {
  @ApiProperty({ type: Money, description: 'What the delivery of an order costs. 0: every delivery is free.' })
  cost!: Money

  @ApiProperty({
    type: Money,
    nullable: true,
    description:
      'From this amount on it costs nothing. It counts what the pieces of an order cost together. Null: there is no such ' +
      'amount, because every delivery is free, or none ever is.',
  })
  freeFrom!: Money | null
}

/** What a country says about a piece that comes back. */
export class CountryReturn {
  @ApiProperty({ type: 'integer', example: 30, description: 'So many days a buyer has to send something back.' })
  days!: number

  @ApiProperty({ type: Money, description: 'What a return costs the buyer. 0: nothing.' })
  fee!: Money
}

export class CountrySettings {
  @ApiProperty({ enum: names, enumName: 'Country' })
  country!: Country

  @ApiProperty({ enum: CURRENCIES, enumName: 'Currency', description: 'Of every amount of this country.' })
  currency!: string

  @ApiProperty({
    type: 'integer',
    example: 19,
    description: 'In percent. Its prices include it. It is set in the code.',
  })
  taxRate!: number

  @ApiProperty({
    enum: WAYS_TO_PAY,
    enumName: 'WayToPay',
    isArray: true,
    description: 'They are set in the code. `noCheckout` says what follows from none.',
  })
  waysToPay!: readonly WayToPay[]

  @ApiProperty({
    type: 'integer',
    nullable: true,
    example: 1,
    description: 'The version of `rule`. A save sends it back. Null, like the rule: nobody has saved one yet.',
  })
  version!: number | null

  @ApiProperty({ type: CountryRule, nullable: true, description: 'Null: nobody has saved one yet.' })
  rule!: CountryRule | null

  @ApiProperty({
    enum: CHECKOUT_BLOCKS,
    enumName: 'CheckoutBlock',
    isArray: true,
    description: 'Why nobody can buy in this country yet, as a bag of it says too. Empty: one can.',
  })
  noCheckout!: CheckoutBlock[]
}

export class AllCountrySettings {
  @ApiProperty({ type: [CountrySettings], description: 'Every country that the shop sells in.' })
  countries!: CountrySettings[]
}

/** What the delivery of pieces for so much costs. The one place that says from where on it costs nothing. */
export const deliveryOf = ({ delivery, freeFrom }: CountryRule, amount: number): Money =>
  freeFrom !== null && amount >= freeFrom.amount ? { ...delivery, amount: 0 } : delivery

/** The delivery as a page says it before anything is in a bag. An amount to reach stands there only when it changes the cost. */
export function deliveryToShow(rule: CountryRule): CountryDelivery {
  const cost = deliveryOf(rule, 0)
  return { cost, freeFrom: cost.amount === 0 ? null : rule.freeFrom }
}

/** Why nobody can buy in this country. Empty: one can. The one place that says so. */
export const blocksOf = (country: Country, rule: CountryRule | null): CheckoutBlock[] => [
  ...(rule === null ? (['no-delivery'] as const) : []),
  ...(COUNTRIES[country].waysToPay.length === 0 ? (['no-way-to-pay'] as const) : []),
]
