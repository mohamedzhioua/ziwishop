/** What turns the direction of all that follows, until somebody closes it. Marks such as U+200E turn nothing, and stay. */
const TURNS = /[\u202a-\u202e\u2066-\u2069]/gu
/** It has no width, and still counts as a space in `\s`: a joint beside it would not be found. */
const NO_SPACE = /\ufeff/gu
/** A line break, and every other sign that is none. */
const BREAKS = /[\p{Cc}\p{Zl}\p{Zp}]+/gu

/**
 * A text of somebody else, such as a name, closed off: it stays on its line, and has its own direction and no say in that of the
 * words around it. These two signs work in plain text and in HTML. `<bdi>` would do the same, but Gmail and Outlook take it out
 * (caniemail.com, read on 2026-12-31).
 */
export const closedOff = (text: string) => `\u2068${onItsLine(text)}\u2069`
const onItsLine = (text: string) => text.replace(TURNS, '').replace(NO_SPACE, '').replace(BREAKS, ' ')

/** What makes a web address or an e-mail address of a word: a dot (also the wide ones), an @ or a colon inside it, and `//`. */
const JOINTS = /(?<=\S)[.\u3002\uff0e\uff61@:](?=\S)|\/(?=\/)/gu

/**
 * What somebody typed who may be anybody, such as the name of a buyer: closed off, and no mail program makes a link of it.
 * Around each joint stands U+200C, which has no width. A browser refuses a web address with that sign in its name, while it drops
 * U+200B and U+2060 and would open the page. "St. John" has no joint: a space follows its dot.
 */
export const typed = (text: string) => `\u2068${withoutLink(onItsLine(text))}\u2069`
const withoutLink = (text: string) => text.replace(JOINTS, '\u200c$&\u200c')

/**
 * What staff mean as a link: a web address with `https://` in front, or an e-mail address. It begins a word, and the sign
 * that ends the sentence behind it is no part of it. An apostrophe may stand before the first kind only: behind that of
 * "o'brien@example.com" would begin the address of somebody else.
 */
const MEANT =
  /(?<![^\s(["'’«“‘])https:\/\/[^\s<>"«»“”]*[^\s<>"«»“”.,;:!?)\]'’…،؛؟]|(?<![^\s(["«“])[\p{L}\p{N}][\p{L}\p{N}._+-]*@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu

/** An address may bring signs that nobody sees, from where it was copied. Then it leads elsewhere than it says. */
const withoutUnseen = (line: string) =>
  line.replace(/https:\/\/\S+|\S+@\S+/gu, (address) => address.replace(/\p{Default_Ignorable_Code_Point}/gu, ''))

/** A piece of a line. With `href` it is a link that somebody means. */
export interface Piece {
  text: string
  href?: string
}

/**
 * One line that staff typed, in its pieces. A link that they mean is one, with each letter that they see. Everything
 * else becomes none, as with `typed`: "merci.Nous" would lead to somebody's shop.
 */
export function piecesOf(line: string): Piece[] {
  const text = withoutUnseen(onItsLine(line))
  const pieces: Piece[] = []
  let at = 0
  for (const { 0: meant, index } of text.matchAll(MEANT)) {
    if (!isSafe(meant)) continue
    pieces.push({ text: withoutLink(text.slice(at, index)) })
    pieces.push({ text: meant, href: meant.startsWith('https://') ? meant : `mailto:${meant}` })
    at = index + meant.length
  }
  return [...pieces, { text: withoutLink(text.slice(at)) }].filter(({ text }) => text !== '')
}

/** `https://shop.example@win.example` shows one place and leads to another, and a name without a dot is no place at all. */
function isSafe(address: string): boolean {
  if (!address.startsWith('https://')) return true
  if (!URL.canParse(address)) return false
  const { hostname, username, password } = new URL(address)
  return hostname.includes('.') && username === '' && password === ''
}

/** HTML that is safe to send. Only `html` makes it. */
class Html {
  constructor(readonly source: string) {}
}
export type { Html }

const escaped = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`)

/** Writes HTML. A text that is put into it stays a text, whatever stands in it. */
export function html(source: TemplateStringsArray, ...parts: (string | Html | Html[])[]): Html {
  const written = parts.map((part) =>
    typeof part === 'string'
      ? escaped(part)
      : [part]
          .flat()
          .map(({ source }) => source)
          .join(''),
  )
  return new Html(String.raw({ raw: source }, ...written))
}
