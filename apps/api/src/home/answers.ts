import { ApiProperty } from '@nestjs/swagger'
import { COUNTRIES, type Country } from '../countries.js'
import { Money } from '../modules/pricing/money.js'

export class HomeTasks {
  @ApiProperty({ type: 'integer', example: 4, description: 'The orders on the tab `to-confirm`.' })
  toConfirm!: number

  @ApiProperty({ type: 'integer', example: 2, description: 'The variants on the page of what is low.' })
  lowStock!: number

  @ApiProperty({
    enum: Object.keys(COUNTRIES),
    isArray: true,
    description: 'Where nobody can buy, because staff have not said yet what a delivery and a return cost there.',
  })
  withoutRule!: Country[]

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'The orders whose buyer did not get an e-mail: those of the list of orders with `mail=given-up`.',
  })
  mailGivenUp!: number
}

export class PeriodNumbers {
  @ApiProperty({ type: String, format: 'date', example: '2026-12-02', description: 'The first day, in `timeZone`.' })
  from!: string

  @ApiProperty({ type: String, format: 'date', example: '2026-12-31', description: 'The last day, up to this time.' })
  to!: string

  @ApiProperty({ type: 'integer', example: 40 })
  orders!: number

  @ApiProperty({ type: Money, description: 'What these orders cost together, with their deliveries.' })
  sales!: Money

  @ApiProperty({ type: Money, nullable: true, description: 'Sales by orders, in whole coins. Null: no order.' })
  average!: Money | null

  @ApiProperty({ type: 'integer', example: 70 })
  pieces!: number
}

export class HomeNumbers {
  @ApiProperty({ enum: Object.keys(COUNTRIES) })
  country!: Country

  @ApiProperty({ type: String, example: 'Africa/Tunis', description: 'A day begins at midnight there.' })
  timeZone!: string

  @ApiProperty({ type: PeriodNumbers, description: 'Today until now, and the 29 days before it.' })
  now!: PeriodNumbers

  @ApiProperty({
    type: PeriodNumbers,
    description: 'The 30 days before those. Its last day ends at the time that it is now, so both are equally long.',
  })
  before!: PeriodNumbers
}
