import { ApiProperty } from '@nestjs/swagger'
import { COUNTRIES, WAYS_TO_PAY, type Country, type WayToPay } from '../../countries.js'
import { CURRENCIES } from '../../currencies.js'
import type { CheckoutBlock } from '../../problem-details.js'
import { Money } from './money.js'

const names = Object.keys(COUNTRIES)

/** What a country asks for a parcel, and for one that comes back. Staff type it. */
export class CountryRule {
  @ApiProperty({ type: Money, description: 'What the delivery of an order costs. 0: always nothing.' })
  delivery!: Money

  @ApiProperty({
    type: Money,
    description:
      'From this amount on the delivery costs nothing. It counts what the pieces cost together. 0: every delivery is free, ' +
      'whatever `delivery` says.',
  })
  freeFrom!: Money

  @ApiProperty({ type: 'integer', example: 30, description: 'So many days a buyer has to send something back.' })
  returnDays!: number

  @ApiProperty({ type: Money, description: 'What a return costs the buyer. 0: nothing.' })
  returnFee!: Money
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
    description: 'They are set in the code. With none, nobody can buy in this country.',
  })
  waysToPay!: readonly WayToPay[]

  @ApiProperty({
    type: 'integer',
    nullable: true,
    example: 1,
    description: 'The version of `rule`. A save sends it back. Null, like the rule: nobody has saved one yet.',
  })
  version!: number | null

  @ApiProperty({ type: CountryRule, nullable: true, description: 'Null: until it is there, nobody can buy here.' })
  rule!: CountryRule | null
}

export class AllCountrySettings {
  @ApiProperty({ type: [CountrySettings], description: 'Every country that the shop sells in.' })
  countries!: CountrySettings[]
}

/** What the delivery of pieces for so much costs. The one place that says from where on it costs nothing. */
export const deliveryOf = ({ delivery, freeFrom }: CountryRule, amount: number): Money =>
  amount >= freeFrom.amount ? { ...delivery, amount: 0 } : delivery

/** Why nobody can buy in this country. Empty: one can. The one place that says so. */
export const blocksOf = (country: Country, rule: CountryRule | null): CheckoutBlock[] => [
  ...(rule === null ? (['no-delivery'] as const) : []),
  ...(COUNTRIES[country].waysToPay.length === 0 ? (['no-way-to-pay'] as const) : []),
]
