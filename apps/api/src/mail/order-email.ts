import { BUSINESS, type Business } from '../business.js'
import type { Country, WayToPay } from '../countries.js'
import type { Language } from '../languages.js'
import { closedOff, html, typed, type Html } from './safe-text.js'
import { WORDS } from './words.js'

/** What the e-mail of an order tells. All of it is the order's own copy. */
export interface OrderInEmail {
  number: string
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
  const facts: [label: string, fact: string][] = [
    ['', together(business.name, business.legalForm)],
    ['', business.address],
    [words.registration, business.registration],
    [words.vatNumber, business.vatNumber],
    [words.email, business.email],
    [words.phone, business.phone],
  ]
  return {
    subject: words.subject(order.number),
    thanks: words.thanks,
    order: words.order(closedOff(order.number)),
    news: together(words.received, order.waitsForCall ? words.weCall : null),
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
    // An empty fact takes the words in front of it along.
    business: facts
      .filter(([, fact]) => fact !== '')
      .map(([label, fact]) => (label === '' ? closedOff(fact) : words.is(label, closedOff(fact)))),
  }
}
type Content = ReturnType<typeof contentOf>

function textOf(content: Content, language: Language): string {
  const { thanks, order, news, items, lines, costs, total, pay, addressTitle, address, returns, business } = content
  const cost = ({ what, cost }: Content['total']) => WORDS[language].is(what, cost)
  const parts = [
    ['ZIWI'],
    [thanks, order],
    [news],
    [items, ...lines.flatMap(({ name, kind, pieces, cost }) => [`- ${name}`, `  ${kind}`, `  ${pieces} = ${cost}`])],
    [...costs.map(cost), cost(total)],
    [pay],
    [addressTitle, ...address],
    returns === null ? [] : [returns],
    business,
  ]
  // A program takes the direction of a line from its first letter, and a name that is closed off does not count.
  const begins = language === 'ar' ? '\u200f' : ''
  return parts
    .filter((part) => part.length > 0)
    .map((part) => part.map((line) => begins + line).join('\n'))
    .join('\n\n')
}

/** The colours of the look (docs/design/README.md). */
const LOOK = { page: '#faf6ef', ink: '#211d18', muted: '#6a6156', line: '#ddd5c7' }
// The typefaces of the shop cannot come along: most programs load none. These stand behind them there too.
const TEXT = "'Segoe UI',Arial,sans-serif"
const TITLE = "Georgia,'Times New Roman',serif"

/** One column without a picture, so nothing is missing where pictures are switched off. The styles stand at each piece. */
function htmlOf(content: Content, language: Language): Html {
  const { subject, thanks, order, news, items, lines, costs, total, pay, addressTitle, address, returns, business } =
    content
  // Outlook and Yahoo know no `start` and no `end` (caniemail.com, read on 2026-12-31), so the side is worked out here.
  const [direction, start, end] = language === 'ar' ? ['rtl', 'right', 'left'] : ['ltr', 'left', 'right']
  // Arabic letters are joined and stand higher.
  const [titleFont, titleHeight] = language === 'ar' ? [TEXT, '1.4'] : [TITLE, '1.2']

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
  const part = (title: string | null, inside: Html | Html[]) =>
    html` <div style="border-top:1px solid ${LOOK.line};padding:20px 0">
      ${title === null ? [] : html`<h2 style="margin:0 0 8px;font-size:16px;font-weight:600">${title}</h2>`} ${inside}
    </div>`
  const muted = (text: string) => html`<div style="color:${LOOK.muted};font-size:14px">${text}</div>`

  return html`<!doctype html>
    <html lang="${language}" dir="${direction}">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>${subject}</title>
      </head>
      <body style="margin:0;padding:0;background:${LOOK.page}">
        <div
          lang="${language}"
          dir="${direction}"
          style="background:${LOOK.page};color:${LOOK.ink};font-family:${TEXT};font-size:16px;line-height:1.55;text-align:${start}"
        >
          <table
            role="presentation"
            align="center"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="max-width:552px;margin:0 auto;font:inherit;color:inherit"
          >
            <tr>
              <td style="padding:28px 16px;text-align:${start}">
                <div style="padding-bottom:20px;font-family:${TITLE};font-size:22px;letter-spacing:3px">ZIWI</div>
                <div style="border-top:1px solid ${LOOK.line};padding:24px 0">
                  <h1
                    style="margin:0 0 6px;font-family:${titleFont};font-size:27px;font-weight:400;line-height:${titleHeight}"
                  >
                    ${thanks}
                  </h1>
                  <div style="font-weight:600">${order}</div>
                  <p style="margin:14px 0 0">${news}</p>
                </div>
                ${part(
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
                )}
                ${part(null, [
                  table([
                    ...costs.map(({ what, cost }) => row(html`${what}`, cost)),
                    row(html`${total.what}`, total.cost, 'font-size:19px;font-weight:600'),
                  ]),
                  html`<p style="margin:10px 0 0">${pay}</p>`,
                ])}
                ${part(addressTitle, eachOnALine(address))} ${returns === null ? [] : part(null, html`${returns}`)}
                ${business.length === 0 ? [] : part(null, business.map(muted))}
              </td>
            </tr>
          </table>
        </div>
      </body>
    </html> `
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
