import type { Business } from '../business.js'
import type { Language } from '../languages.js'
import { closedOff, html, type Html } from './safe-text.js'
import type { Words } from './words.js'

/** The colours of the look (docs/design/README.md). */
const LOOK = { page: '#faf6ef', ink: '#211d18', muted: '#6a6156', line: '#ddd5c7', accent: '#2f4a35' }
// The typefaces of the shop cannot come along: most programs load none. These stand behind them there too.
const TEXT = "'Segoe UI',Arial,sans-serif"
const TITLE = "Georgia,'Times New Roman',serif"

/** Where a line begins and ends. Outlook and Yahoo know no `start` and no `end` (caniemail.com, read on 2026-12-31). */
export const sidesOf = (language: Language) =>
  language === 'ar'
    ? ({ direction: 'rtl', start: 'right', end: 'left' } as const)
    : ({ direction: 'ltr', start: 'left', end: 'right' } as const)

/** One part of a letter, behind a line. */
export const part = (title: string | null, inside: Html | Html[]) =>
  html` <div style="border-top:1px solid ${LOOK.line};padding:20px 0">
    ${title === null ? [] : html`<h2 style="margin:0 0 8px;font-size:16px;font-weight:600">${title}</h2>`} ${inside}
  </div>`
export const muted = (text: string) => html`<div style="color:${LOOK.muted};font-size:14px">${text}</div>`
/** A link as a button. Outlook gives no room to a link, but it does to a cell with a colour. */
export const button = (what: string, page: string) =>
  html` <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 8px;font:inherit">
    <tr>
      <td bgcolor="${LOOK.accent}" style="padding:12px 24px;background:${LOOK.accent}">
        <a href="${page}" style="color:${LOOK.page};text-decoration:none">${what}</a>
      </td>
    </tr>
  </table>`

interface Letter {
  subject: string
  title: string
  /** Which order it is about. */
  order: string
  /** What stands right below that. */
  says: Html
}

/**
 * The HTML of every e-mail: one column without a picture, so nothing is missing where pictures are switched off. The
 * styles stand at each piece.
 */
export function letter({ subject, title, order, says }: Letter, language: Language, parts: (Html | Html[])[]): Html {
  const { direction, start } = sidesOf(language)
  // Arabic letters are joined and stand higher.
  const [titleFont, titleHeight] = language === 'ar' ? [TEXT, '1.4'] : [TITLE, '1.2']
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
                    ${title}
                  </h1>
                  <div style="font-weight:600">${order}</div>
                  ${says}
                </div>
                ${parts.flat()}
              </td>
            </tr>
          </table>
        </div>
      </body>
    </html> `
}

/** The same in plain text: a line for each text, and an empty one between two parts. A part without a line is left out. */
export const inPlainText = (parts: string[][]) =>
  parts
    .filter((part) => part.length > 0)
    .map((part) => part.join('\n'))
    .join('\n\n')

/** A program takes the direction of a line from its first letter, and a name that is closed off does not count. */
export const beginsIn = (language: Language) => (line: string) => (language === 'ar' ? '\u200f' : '') + line

/** The facts of the business, one on each line. An empty one takes the words in front of it along. */
export function factsOf(business: Business, words: Words): string[] {
  const facts: [label: string, fact: string][] = [
    ['', [business.name, business.legalForm].filter(Boolean).join(' ')],
    ['', business.address],
    [words.registration, business.registration],
    [words.vatNumber, business.vatNumber],
    [words.email, business.email],
    [words.phone, business.phone],
  ]
  return facts
    .filter(([, fact]) => fact !== '')
    .map(([label, fact]) => (label === '' ? closedOff(fact) : words.is(label, closedOff(fact))))
}
