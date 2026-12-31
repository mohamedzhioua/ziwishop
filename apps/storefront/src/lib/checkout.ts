import {
  shopBagCheckout,
  shopOrdersBuy,
  shopLastOrderOne,
  type BagLine,
  type BagProblem,
  type Checkout,
  type CheckoutBlock,
  type Order,
  type ProblemDetails,
} from '@ziwishop/api-client'

import { placeOf, type Locale } from '@/i18n/routing'

import { changeInTurn, connection, inTurn, knownBag, look, lookAtBag, queryOf } from './bag'
import { FIELDS, type Field, type Typed } from './typed'

/**
 * The most signs that the API takes in each field. It alone decides (`shop-orders.controller.ts`): here they stand for the
 * sentence that says so.
 */
export const MOST: Record<Field, number> = {
  email: 254,
  phone: 30,
  name: 100,
  addressLine1: 100,
  addressLine2: 100,
  postcode: 12,
  town: 100,
}

/** What is wrong in a field: the keys of its sentences. */
export type Wrong = 'missing' | 'tooLong' | 'notValid'

/** A line of the bag that keeps it from being bought. */
type LineInTheWay = BagLine & { problem: BagProblem }

/** Why there is no checkout, or none any more. `lines` can be empty: then the bag has changed again meanwhile. */
export type Shut =
  | { is: 'empty' }
  | { is: 'noCheckout'; why: readonly CheckoutBlock[] }
  | { is: 'inTheWay'; lines: LineInTheWay[] }
  | { is: 'over'; until: string }
  | { is: 'beingSaved' }
  | { is: 'failed' }

export type Opened = { is: 'open'; checkout: Checkout } | Shut

/** What a press on the button led to. `lost`: no bag here has this key. `unsure`: nobody can say whether there is an order. */
export type Bought =
  | { is: 'ordered'; order: Order }
  | { is: 'alreadyOrdered'; number: string }
  | { is: 'wrong'; fields: Partial<Record<Field, Wrong>> }
  | { is: 'changed' }
  | { is: 'lost' }
  | { is: 'unsure' }
  | Shut

const client = connection(10_000)
/** A purchase may wait for its turn at the API and is asked again there, and a phone may be on a slow line. */
const patient = connection(20_000)

/** Holds the pieces of the bag and says what they cost. It changes nothing in the bag, so it needs no turn among the tabs. */
export const openCheckout = (locale: Locale): Promise<Opened> => inTurn(() => open(locale))

async function open(locale: Locale): Promise<Opened> {
  const { data, error } = await shopBagCheckout({ client, query: queryOf(locale) })
  return data ? { is: 'open', checkout: data } : ((await shutBy(error, locale)) ?? { is: 'failed' })
}

/**
 * Buys what this checkout shows. The same key again makes no second order, so after no answer the same press is right. When the
 * bag, a price or a rule is another one by now, nothing is bought: the buyer has to see it first.
 */
export const buy = (locale: Locale, { key, seen, addressNeeds }: Checkout, typed: Typed): Promise<Bought> =>
  changeInTurn<Bought>({ is: 'failed' }, async () => {
    const { email = '', name = '', addressLine1 = '', addressLine2 = '', town = '' } = typed
    const phone = addressNeeds.includes('phone') ? (typed.phone ?? '') : null
    const postcode = addressNeeds.includes('postcode') ? (typed.postcode ?? '') : null
    const { data, error } = await shopOrdersBuy({
      client: patient,
      query: queryOf(locale),
      // The answer of the checkout names no way to pay, and there is only this one.
      body: { key, seen, wayToPay: 'cash', email, name, phone, addressLine1, addressLine2, postcode, town },
      // It goes on when the page is left meanwhile.
      keepalive: true,
    })
    if (data) {
      // The number in the header.
      void lookAtBag(locale)
      return { is: 'ordered', order: data }
    }
    const { type, number } = (error ?? {}) as Partial<ProblemDetails>
    if (type === '/problems/already-ordered' && number) {
      void lookAtBag(locale)
      return { is: 'alreadyOrdered', number }
    }
    const says = saysIn(error)
    const fields = Object.fromEntries(
      FIELDS.flatMap((field) => {
        const code = says(`/${field}`)
        return code ? [[field, code === 'missing' ? code : code === 'too-long' ? 'tooLong' : 'notValid']] : []
      }),
    ) as Partial<Record<Field, Wrong>>
    if (Object.keys(fields).length > 0) return { is: 'wrong', fields }
    if (says('/seen')) return { is: 'changed' }
    if (says('/key')) return { is: 'lost' }
    if (says('/wayToPay')) return { is: 'noCheckout', why: ['no-way-to-pay'] }
    return (await shutBy(error, locale)) ?? { is: 'unsure' }
  })

/** The number of the last order of this browser in this country, for one day. Null: none, or no answer. */
export async function lastNumber(locale: Locale): Promise<string | null> {
  const { data } = await shopLastOrderOne({ client, query: { country: placeOf(locale).country } })
  return data?.number ?? null
}

/** Gives the code that a refusal has for a field. Without an answer the error is one of the browser, and has none. */
function saysIn(error: unknown) {
  const { fields = [] } = (error ?? {}) as Partial<ProblemDetails>
  return (field: string) => fields.find((wrong) => wrong.field === field)?.code
}

/** What a refusal says of the whole checkout. Null: it was none, but an error. */
async function shutBy(error: unknown, locale: Locale): Promise<Shut | null> {
  const { type, fields = [], why = [], until } = (error ?? {}) as Partial<ProblemDetails>
  if (type === '/problems/being-saved') return { is: 'beingSaved' }
  if (type === '/problems/no-checkout') return { is: 'noCheckout', why }
  if (type === '/problems/checkout-over' && until) return { is: 'over', until }
  if (saysIn(error)('/lines')) return { is: 'empty' }
  if (!fields.some(({ field }) => field.startsWith('/lines/'))) return null
  // The refusal counts the lines of the bag of now, which another tab may have changed. So that one says which they are.
  if (!(await look(locale))) return { is: 'inTheWay', lines: [] }
  const lines = knownBag()?.lines ?? []
  return { is: 'inTheWay', lines: lines.filter((line): line is LineInTheWay => line.problem !== null) }
}
