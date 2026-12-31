import { BUSINESS, type Business } from '../business.js'
import type { Language } from '../languages.js'
import { beginsIn, factsOf, inPlainText, letter, muted, part } from './letter.js'
import { closedOff, html, piecesOf } from './safe-text.js'
import { WORDS } from './words.js'

/** A note of staff that goes to the customer. */
export interface NoteInEmail {
  /** That of the order, for people. */
  number: string
  /** That of the purchase. */
  language: Language
  /** What staff typed, with its line breaks. */
  words: string
}

/**
 * The e-mail of a note: the words of staff, and around them those of the shop in the language of the purchase. Each line
 * of staff has its own direction, because they may write in another language.
 */
export function noteEmail(
  { number, language, words: typed }: NoteInEmail,
  business: Business = BUSINESS,
): { subject: string; html: string; text: string } {
  const words = WORDS[language]
  const [subject, title] = [words.aboutSubject(number), words.about]
  const order = words.order(closedOff(number))
  const facts = factsOf(business, words)
  const lines = typed.split('\n').map(piecesOf)

  const inHtml = lines.map((pieces) => {
    const inside = pieces.map(({ text, href }) =>
      href === undefined ? html`${text}` : html`<a href="${href}" dir="ltr" style="color:inherit">${text}</a>`,
    )
    // An empty line needs a sign in it, or it has no height.
    return html`<div>${inside.length === 0 ? '\u00a0' : [html`⁨`, ...inside, html`⁩`]}</div>`
  })
  const says = html`<div style="margin:14px 0 0">${inHtml}</div>`
  const ours = (some: string[]) => some.map(beginsIn(language))
  return {
    subject,
    html: letter({ subject, title, order, says }, language, [facts.length === 0 ? [] : part(null, facts.map(muted))])
      .source,
    text: inPlainText([
      ours(['ZIWI']),
      ours([title, order]),
      // Each stands on a line of its own and takes its direction from its first letter. A sign that closes it off would
      // become a part of the address at its end.
      lines.map((pieces) => pieces.map(({ text }) => text).join('')),
      ours(facts),
    ]),
  }
}
