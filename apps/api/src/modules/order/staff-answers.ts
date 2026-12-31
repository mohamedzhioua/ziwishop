import { ApiProperty, type ApiPropertyOptions } from '@nestjs/swagger'
import { COUNTRIES, type Country } from '../../countries.js'
import { LANGUAGES, type Language } from '../../languages.js'
import { Money } from '../pricing/money.js'
import { OrderLine } from './answers.js'

/** The tabs of the list. An order stands on `all`, and on each other one that fits. */
export const ORDER_TABS = ['all', 'to-confirm', 'to-send', 'cancelled'] as const
export type OrderTab = (typeof ORDER_TABS)[number]

/** What staff can do with an order. Each is the last part of the address of its route. */
export const ORDER_ACTS = ['confirm', 'cancel', 'money-received', 'money-taken-back'] as const
export type OrderAct = (typeof ORDER_ACTS)[number]

/** Why an act was not done to an order. A closed list, so that a page has a sentence for each. */
const WHY_NOT = [
  'unknown',
  'is-cancelled',
  'is-confirmed',
  'needs-no-call',
  'is-paid',
  'is-not-paid',
  'being-saved',
] as const
export type WhyNot = (typeof WHY_NOT)[number]

/** Why staff cancel an order. */
export const CANCEL_REASONS = ['not-confirmed', 'buyer-asked', 'no-piece', 'other'] as const
export type CancelReason = (typeof CANCEL_REASONS)[number]

export const PAYMENT_STATES = ['waiting', 'paid'] as const
export type PaymentState = (typeof PAYMENT_STATES)[number]
const DELIVERY_STATES = ['not-sent'] as const
type DeliveryState = (typeof DELIVERY_STATES)[number]

const ORDER_EVENTS = ['ordered', 'confirmed', 'paid', 'not-paid', 'cancelled', 'mail-sent', 'mail-given-up'] as const
export type OrderEvent = (typeof ORDER_EVENTS)[number]

const id: ApiPropertyOptions = { type: String, format: 'uuid' }
const moment = { type: String, format: 'date-time' } as const
const typed = { type: String, nullable: true } as const

/** What the list and the page of one order both say. */
class OrderInAdmin {
  @ApiProperty(id)
  id!: string

  @ApiProperty({ type: String, example: 'K7MP-3XQ9', description: 'The number for people.' })
  number!: string

  @ApiProperty(moment)
  orderedAt!: Date

  @ApiProperty({ enum: Object.keys(COUNTRIES), description: 'Where it was bought, and where the parcel goes.' })
  country!: Country

  @ApiProperty({
    enum: ORDER_TABS,
    enumName: 'OrderTab',
    isArray: true,
    description:
      'The tabs on which it stands, beside `all`. `to-confirm`: it needs a call and had none. `to-send`: it is confirmed or ' +
      'paid, and not sent. One that is paid and had no call yet stands on both. One that is cancelled on neither.',
  })
  tabs!: OrderTab[]

  @ApiProperty({
    type: 'integer',
    nullable: true,
    example: 185,
    description: 'For how many whole minutes it has waited for its call. Null: it is not to be confirmed.',
  })
  waits!: number | null

  @ApiProperty({ enum: PAYMENT_STATES, enumName: 'PaymentState' })
  paymentState!: PaymentState

  @ApiProperty({ enum: DELIVERY_STATES, enumName: 'DeliveryState', description: 'It never moves with the payment.' })
  deliveryState!: DeliveryState

  @ApiProperty({
    enum: ORDER_ACTS,
    enumName: 'OrderAct',
    isArray: true,
    description: 'What staff can do with it now. Every other act would be refused.',
  })
  acts!: OrderAct[]
}

export class ListedOrder extends OrderInAdmin {
  @ApiProperty({
    ...typed,
    example: 'Amal Exemple',
    description: 'Who bought. Null: an order without an address. Everything else of it is on the page of the order.',
  })
  name!: string | null

  @ApiProperty({ type: 'integer', example: 3, description: 'All pieces of all its lines.' })
  pieces!: number

  @ApiProperty({
    type: 'integer',
    nullable: true,
    example: 2,
    description: 'How many of these are of the variant that was asked for. Null: none was.',
  })
  piecesOfVariant!: number | null

  @ApiProperty({ type: Money, description: 'What all of it costs, with its delivery.' })
  total!: Money
}

/** The variant whose orders are listed, called as in the lines of an order. */
export class AskedVariant {
  @ApiProperty({ type: String, example: 'Merino crew-neck' })
  name!: string

  @ApiProperty({ type: String, example: 'Navy' })
  colour!: string

  @ApiProperty({ type: String, example: 'M' })
  size!: string

  @ApiProperty({ type: String, example: 'CREW-NAVY-M' })
  code!: string
}

export class OrderCounts implements Record<OrderTab, number> {
  @ApiProperty({ type: 'integer', example: 60 })
  all!: number

  @ApiProperty({ type: 'integer', example: 4 })
  'to-confirm'!: number

  @ApiProperty({ type: 'integer', example: 12 })
  'to-send'!: number

  @ApiProperty({ type: 'integer', example: 2 })
  cancelled!: number
}

export class AdminOrderList {
  @ApiProperty({ type: 'integer', example: 1 })
  page!: number

  @ApiProperty({ type: 'integer', example: 24, description: 'The most orders on a page.' })
  size!: number

  @ApiProperty({ type: 'integer', example: 4, description: 'The orders on all pages of this tab together.' })
  total!: number

  @ApiProperty({ type: OrderCounts, description: 'How many orders each tab has, of those that were asked for.' })
  counts!: OrderCounts

  @ApiProperty({
    type: AskedVariant,
    nullable: true,
    description:
      'The variant that was asked for with `variant`, also when no order holds a piece of it. With the names of today, in the ' +
      'main language. Null: none was asked for, or none has this id.',
  })
  variant!: AskedVariant | null

  @ApiProperty({
    type: [ListedOrder],
    description: 'On `to-confirm` the one that waits longest comes first, on every other tab the newest.',
  })
  orders!: ListedOrder[]
}

export class OrderCosts {
  @ApiProperty({ type: Money, description: 'What the pieces cost together.' })
  pieces!: Money

  @ApiProperty({ type: Money })
  delivery!: Money

  @ApiProperty({ type: Money, description: 'Both together. That is what the buyer pays.' })
  total!: Money
}

export class OrderReturnRule {
  @ApiProperty({ type: 'integer', example: 30, description: 'So many days the buyer has to send something back.' })
  days!: number

  @ApiProperty({ type: Money })
  fee!: Money
}

export class OrderContact {
  @ApiProperty({ type: String, example: 'amal@example.com' })
  email!: string

  @ApiProperty({ type: String, example: 'Amal Exemple' })
  name!: string

  @ApiProperty(typed)
  phone!: string | null

  @ApiProperty({ type: String, example: '12 rue Exemple' })
  addressLine1!: string

  @ApiProperty(typed)
  addressLine2!: string | null

  @ApiProperty(typed)
  postcode!: string | null

  @ApiProperty({ type: String, example: 'Exempleville' })
  town!: string
}

export class OrderHistoryLine {
  @ApiProperty(moment)
  moment!: Date

  @ApiProperty({ enum: ORDER_EVENTS, enumName: 'OrderEvent' })
  event!: OrderEvent
}

export class AdminOrder extends OrderInAdmin {
  @ApiProperty({ enum: LANGUAGES, enumName: 'Language', description: 'The language in which the buyer read the shop.' })
  language!: Language

  @ApiProperty({ ...moment, nullable: true, description: 'Null: nobody has confirmed it by phone.' })
  confirmedAt!: Date | null

  @ApiProperty({ ...moment, nullable: true, description: 'Null: it is not cancelled.' })
  cancelledAt!: Date | null

  @ApiProperty({ enum: CANCEL_REASONS, enumName: 'CancelReason', nullable: true })
  cancelReason!: CancelReason | null

  @ApiProperty({ type: [OrderLine], description: 'With the names of that moment, in the main language.' })
  lines!: OrderLine[]

  @ApiProperty({ type: OrderCosts })
  costs!: OrderCosts

  @ApiProperty({
    type: OrderReturnRule,
    nullable: true,
    description: 'What the buyer was told about a return. Null: nothing, because nobody had said yet what holds there.',
  })
  returnRule!: OrderReturnRule | null

  @ApiProperty({
    type: OrderContact,
    nullable: true,
    description:
      'Who bought, and where the parcel goes. Null: it was bought before addresses were kept, or it was erased.',
  })
  address!: OrderContact | null

  @ApiProperty({ type: [OrderHistoryLine], description: 'The newest first.' })
  history!: OrderHistoryLine[]

  @ApiProperty({
    enum: ORDER_ACTS,
    enumName: 'OrderAct',
    nullable: true,
    description: 'The one of these that comes next. Null: nothing is waited for.',
  })
  next!: OrderAct | null
}

export class OrderRefused {
  @ApiProperty(id)
  id!: string

  @ApiProperty({
    enum: WHY_NOT,
    enumName: 'WhyNot',
    description:
      'What is so now, perhaps because somebody else was faster. `unknown`: no order has this id. `being-saved`: it is being ' +
      'changed elsewhere, for longer than this waits, or the others took so long that its turn did not come. That one can be ' +
      'sent again.',
  })
  why!: WhyNot
}

export class OrdersActedOn {
  @ApiProperty({ type: [String], format: 'uuid', description: 'The orders to which it was done.' })
  done!: string[]

  @ApiProperty({ type: [OrderRefused], description: 'The others. Nothing of them was changed.' })
  refused!: OrderRefused[]
}
