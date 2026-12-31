import { BUSINESS, type Business } from '../business.js'
import type { Country, WayToPay } from '../countries.js'
import type { Language } from '../languages.js'
import { beginsIn, button, factsOf, inPlainText, letter, muted, part, sidesOf } from './letter.js'
import { closedOff, html, typed, type Html } from './safe-text.js'
import { WORDS } from './words.js'

/** What the e-mail of an order tells. All of it is the order's own copy. */
export interface OrderInEmail {
  number: string
  /** The address of the page where a buyer follows an order, and nothing of this one in it. */
  page: string
  country: Country
  language: Language
  currency: string
  lines: { name: string; colour: string; size: string; pieces: number; price: number; discount: number }[]
  delivery: number
  way: WayToPay
  /** Somebody still has to confirm it by phone. */
  waitsForCall: boolean
  /** 0: nobody had said it when this was bought. */
  returnDays: number
  returnFee: number
  address: {
    name: string
    phone: string | null
    addressLine1: string
    addressLine2: string | null
    postcode: string | null
    town: string
  }
}

/** An amount as the shop front writes it (its `price.ts`), closed off. */
function priceIn({ language, country, currency }: OrderInEmail) {
  const style = { style: 'currency', currency, numberingSystem: 'latn', currencyDisplay: 'narrowSymbol' } as const
  const format = new Intl.NumberFormat(`${language}-${country.toUpperCase()}`, style)
  const decimals = format.resolvedOptions().maximumFractionDigits ?? 2
  return (amount: number) => closedOff(`${format.format(amount / 10 ** decimals)}\u200e`)
}

/** All that is said, once for the HTML and the plain text. What is not ours is closed off here. */
function contentOf(order: OrderInEmail, business: Business) {
  const words = WORDS[order.language]
  const price = priceIn(order)
  const lines = order.lines.map((line) => ({ ...line, cost: line.pieces * line.price - line.discount }))
  const ofPieces = lines.reduce((sum, { cost }) => sum + cost, 0)
  const total = price(ofPieces + order.delivery)
  const { name, phone, addressLine1, addressLine2, postcode, town } = order.address
  const together = (...parts: (string | null)[]) => parts.filter(Boolean).join(' ')
  const fee = order.returnFee === 0 ? words.returnFree : words.returnCosts(price(order.returnFee))
  return {
    subject: words.subject(order.number),
    thanks: words.thanks,
    order: words.order(closedOff(order.number)),
    news: together(words.received, order.waitsForCall ? words.weCall : null),
    follow: { what: words.follow, page: order.page, with: words.followWith },
    items: words.items,
    lines: lines.map(({ name, colour, size, pieces, price: each, cost }) => ({
      name: closedOff(name),
      kind: words.kind(closedOff(colour), closedOff(size)),
      pieces: `${pieces} × ${price(each)}`,
      cost: price(cost),
    })),
    costs: [
      { what: words.pieces, cost: price(ofPieces) },
      { what: words.delivery, cost: order.delivery === 0 ? words.free : price(order.delivery) },
    ],
    total: { what: words.total, cost: total },
    pay: words.pay[order.way](total),
    addressTitle: words.address,
    address: [name, addressLine1, addressLine2, together(postcode, town), phone]
      .filter((line) => line !== null)
      .map(typed),
    returns: order.returnDays === 0 ? null : together(words.returnDays(order.returnDays), fee),
    business: factsOf(business, words),
  }
}
type Content = ReturnType<typeof contentOf>

function textOf(content: Content, language: Language): string {
  const { thanks, order, news, follow, items, lines, costs, total, pay, addressTitle, address, returns, business } =
    content
  const cost = ({ what, cost }: Content['total']) => WORDS[language].is(what, cost)
  const parts = [
    ['ZIWI'],
    [thanks, order],
    [news],
    // The address is not closed off: a mail program would take the sign behind it for a part of it.
    [WORDS[language].is(follow.what, follow.page), follow.with],
    [items, ...lines.flatMap(({ name, kind, pieces, cost }) => [`- ${name}`, `  ${kind}`, `  ${pieces} = ${cost}`])],
    [...costs.map(cost), cost(total)],
    [pay],
    [addressTitle, ...address],
    returns === null ? [] : [returns],
    business,
  ]
  return inPlainText(parts.map((part) => part.map(beginsIn(language))))
}

function htmlOf(content: Content, language: Language): Html {
  const {
    subject,
    thanks,
    order,
    news,
    follow,
    items,
    lines,
    costs,
    total,
    pay,
    addressTitle,
    address,
    returns,
    business,
  } = content
  const { start, end } = sidesOf(language)

  const eachOnALine = (texts: string[]) => texts.map((text) => html`<div>${text}</div>`)
  const row = (first: Html, last: string, style = '') =>
    html` <tr>
      <td style="padding:6px 0;text-align:${start};vertical-align:top;${style}">${first}</td>
      <td style="padding:6px 0;padding-${start}:16px;text-align:${end};vertical-align:top;white-space:nowrap;${style}">
        ${last}
      </td>
    </tr>`
  const table = (rows: Html[]) =>
    html`<table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      style="border-collapse:collapse;font:inherit"
    >
      ${rows}
    </table>`

  const says = html`<p style="margin:14px 0 0">${news}</p>
    ${button(follow.what, follow.page)} ${muted(follow.with)}`
  return letter({ subject, title: thanks, order, says }, language, [
    part(
      items,
      table(
        lines.map(({ name, kind, pieces, cost }) =>
          row(
            html`<div>${name}</div>
              ${muted(kind)}${muted(pieces)}`,
            cost,
          ),
        ),
      ),
    ),
    part(null, [
      table([
        ...costs.map(({ what, cost }) => row(html`${what}`, cost)),
        row(html`${total.what}`, total.cost, 'font-size:19px;font-weight:600'),
      ]),
      html`<p style="margin:10px 0 0">${pay}</p>`,
    ]),
    part(addressTitle, eachOnALine(address)),
    returns === null ? [] : part(null, html`${returns}`),
    business.length === 0 ? [] : part(null, business.map(muted)),
  ])
}

/** The e-mail of an order, in the language in which it was bought. */
export function orderEmail(order: OrderInEmail, business = BUSINESS): { subject: string; html: string; text: string } {
  const content = contentOf(order, business)
  return {
    subject: content.subject,
    html: htmlOf(content, order.language).source,
    text: textOf(content, order.language),
  }
}
