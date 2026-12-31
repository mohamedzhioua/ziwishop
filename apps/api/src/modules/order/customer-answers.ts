import { ApiProperty } from '@nestjs/swagger'
import { COUNTRIES, type Country } from '../../countries.js'
import { Money } from '../pricing/money.js'
import { ListedOrder } from './staff-answers.js'

export class BoughtInCountry {
  @ApiProperty({ enum: Object.keys(COUNTRIES) })
  country!: Country

  @ApiProperty({ type: 'integer', example: 3, description: 'Without the cancelled ones.' })
  orders!: number

  @ApiProperty({ type: Money, description: 'What these cost together, with their deliveries, paid or not.' })
  total!: Money
}

export class ListedCustomer {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'The id of their newest order. The page of a customer is found by the id of any of their orders.',
  })
  id!: string

  @ApiProperty({ type: String, example: 'Amal Exemple', description: 'As in their newest order.' })
  name!: string

  @ApiProperty({
    type: String,
    example: 'amal@example.com',
    description: 'As in their newest order. All orders with this address are of one customer, whatever its capitals.',
  })
  email!: string

  @ApiProperty({ type: String, format: 'date-time' })
  lastOrderedAt!: Date

  @ApiProperty({ type: 'integer', example: 4, description: 'All their orders, also the cancelled ones.' })
  orders!: number

  @ApiProperty({ type: 'integer', example: 1 })
  cancelled!: number

  @ApiProperty({
    type: [BoughtInCountry],
    description: 'One for each country and currency. Two of them are never added. Empty: every order is cancelled.',
  })
  bought!: BoughtInCountry[]
}

export class CustomerList {
  @ApiProperty({ type: 'integer', example: 1 })
  page!: number

  @ApiProperty({ type: 'integer', example: 24, description: 'The most customers on a page.' })
  size!: number

  @ApiProperty({ type: 'integer', example: 40, description: 'The customers on all pages together.' })
  total!: number

  @ApiProperty({ type: [ListedCustomer], description: 'Whoever ordered last comes first.' })
  customers!: ListedCustomer[]
}

export class PastOrders {
  @ApiProperty({ type: 'integer', example: 1 })
  page!: number

  @ApiProperty({ type: 'integer', example: 24, description: 'The most orders on a page.' })
  size!: number

  @ApiProperty({ type: 'integer', example: 4, description: 'The orders on all pages together.' })
  total!: number

  @ApiProperty({ type: [ListedOrder], description: 'As on the list of orders, the newest first.' })
  orders!: ListedOrder[]
}

export class Customer extends ListedCustomer {
  @ApiProperty({ type: String, nullable: true, description: 'As in their newest order.' })
  phone!: string | null

  @ApiProperty({ type: PastOrders })
  pastOrders!: PastOrders
}
