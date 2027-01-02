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

import { shop } from '@/first-shop'
import { placeOf, type Locale } from '@/i18n/routing'

import { changeInTurn, connection, inTurn, knownBag, look, lookAtBag, queryOf } from './bag'
import { readTab, writeTab } from './tab-memory'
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
  /** Others have their turn for so many minutes. */
  | { is: 'over'; minutes: number }
  | { is: 'beingSaved' }
  | { is: 'failed' }

export type Opened = { is: 'open'; checkout: Checkout } | Shut

/**
 * What a press on the button led to. `lost`: no bag here has this key. `unsure`: nobody can say whether there is an order.
 * `lostInDoubt`: the first of them after the second one, so nobody can say it either.
 */
export type Bought =
  | { is: 'ordered'; order: Order }
  | { is: 'alreadyOrdered'; number: string }
  | { is: 'wrong'; fields: Partial<Record<Field, Wrong>> }
  | { is: 'changed' }
  | { is: 'lost' }
  | { is: 'lostInDoubt' }
  | { is: 'unsure' }
  | Shut

const client = connection(10_000)
/** A purchase may wait for its turn at the API and is asked again there, and a phone may be on a slow line. */
const patient = connection(20_000)

/** The minutes that others have after the 15 of a checkout (`bag.service.ts`), for an answer without a clock. */
const REST = 2

/** Holds the pieces of the bag and says what they cost. It changes nothing in the bag, so it needs no turn among the tabs. */
export const openCheckout = (locale: Locale): Promise<Opened> => inTurn(() => open(locale))

async function open(locale: Locale): Promise<Opened> {
  const { data, error, response } = await shopBagCheckout({ client, path: { shop }, query: queryOf(locale) })
  return data ? { is: 'open', checkout: data } : ((await shutBy(error, locale, response)) ?? { is: 'failed' })
}

/**
 * The keys of the purchases that this tab sent and got no answer to, also when their page was thrown away meanwhile. Each bag has
 * its own key.
 */
const doubtOf = (locale: Locale) => `unanswered-${placeOf(locale).country}`
const keysInDoubt = (locale: Locale) => readTab<string[]>(doubtOf(locale)) ?? []
const keepInDoubt = (locale: Locale, keys: string[]) => writeTab(doubtOf(locale), keys.length > 0 ? keys : null)
export const isInDoubt = (locale: Locale) => keysInDoubt(locale).length > 0
/** There is an answer, or the buyer has read the number of the order. */
export const endDoubt = (locale: Locale) => keepInDoubt(locale, [])

/**
 * The API says this only of a bag that it has found, and a bag that was bought is gone: no press with its key made an order.
 * That one cannot pay so in this country it says before it looks for the bag.
 */
const isUnbought = (bought: Bought) =>
  bought.is === 'changed' ||
  bought.is === 'inTheWay' ||
  (bought.is === 'noCheckout' && bought.why.includes('no-delivery'))

/**
 * Buys what this checkout shows. The same key again makes no second order, so after no answer the same press is right. When the
 * bag, a price or a rule is another one by now, nothing is bought: the buyer has to see it first.
 */
export const buy = (locale: Locale, checkout: Checkout, typed: Typed): Promise<Bought> =>
  changeInTurn<Bought>({ is: 'failed' }, async () => {
    const before = keysInDoubt(locale)
    const others = before.filter((key) => key !== checkout.key)
    keepInDoubt(locale, [...others, checkout.key])
    const bought = await send(locale, checkout, typed)
    if (bought.is === 'ordered' || bought.is === 'alreadyOrdered') endDoubt(locale)
    // Another refusal says nothing of an earlier press, and none says anything of another bag: that press stays in doubt.
    else if (bought.is !== 'unsure') keepInDoubt(locale, isUnbought(bought) ? others : before)
    return bought.is === 'lost' && before.includes(checkout.key) ? { is: 'lostInDoubt' } : bought
  })

async function send(locale: Locale, { key, seen, addressNeeds }: Checkout, typed: Typed): Promise<Bought> {
  const { email = '', name = '', addressLine1 = '', addressLine2 = '', town = '' } = typed
  const phone = addressNeeds.includes('phone') ? (typed.phone ?? '') : null
  const postcode = addressNeeds.includes('postcode') ? (typed.postcode ?? '') : null
  const { data, error, response } = await shopOrdersBuy({
    client: patient,
    path: { shop },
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
  const fields = wrongIn(error, FIELDS)
  if (Object.keys(fields).length > 0) return { is: 'wrong', fields }
  if (says('/seen')) return { is: 'changed' }
  if (says('/key')) return { is: 'lost' }
  if (says('/wayToPay')) return { is: 'noCheckout', why: ['no-way-to-pay'] }
  return (await shutBy(error, locale, response)) ?? { is: 'unsure' }
}

/** The number of the last order of this browser in this country, for one day. Null: none. Undefined: no answer. */
export async function lastNumber(locale: Locale): Promise<string | null | undefined> {
  const { data } = await shopLastOrderOne({ client, path: { shop }, query: { country: placeOf(locale).country } })
  return data?.number
}

/** Gives the code that a refusal has for a field. Without an answer the error is one of the browser, and has none. */
function saysIn(error: unknown) {
  const { fields = [] } = (error ?? {}) as Partial<ProblemDetails>
  return (field: string) => fields.find((wrong) => wrong.field === field)?.code
}

/** Which of these fields a refusal names, each with what is wrong in it. */
export function wrongIn<Name extends string>(error: unknown, names: readonly Name[]) {
  const says = saysIn(error)
  return Object.fromEntries(
    names.flatMap((name) => {
      const code = says(`/${name}`)
      return code ? [[name, code === 'missing' ? code : code === 'too-long' ? 'tooLong' : 'notValid']] : []
    }),
  ) as Partial<Record<Name, Wrong>>
}

/** What a refusal says of the whole checkout. Null: it was none, but an error. */
async function shutBy(error: unknown, locale: Locale, answer?: Response): Promise<Shut | null> {
  const { type, fields = [], why = [], until } = (error ?? {}) as Partial<ProblemDetails>
  if (type === '/problems/being-saved') return { is: 'beingSaved' }
  if (type === '/problems/no-checkout') return { is: 'noCheckout', why }
  if (type === '/problems/checkout-over' && until) {
    // From the clock of the answer, which has no parts of a second: the one of a phone can be wrong.
    const left = Date.parse(until) - Date.parse(answer?.headers.get('date') ?? '') - 1_000
    return { is: 'over', minutes: Math.max(1, Math.ceil(left / 60_000) || REST) }
  }
  if (saysIn(error)('/lines')) return { is: 'empty' }
  if (!fields.some(({ field }) => field.startsWith('/lines/'))) return null
  // The refusal counts the lines of the bag of now, which another tab may have changed. So that one says which they are.
  if (!(await look(locale))) return { is: 'inTheWay', lines: [] }
  const lines = knownBag()?.lines ?? []
  return { is: 'inTheWay', lines: lines.filter((line): line is LineInTheWay => line.problem !== null) }
}
