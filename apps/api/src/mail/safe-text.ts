/** What turns the direction of all that follows, until somebody closes it. Marks such as U+200E turn nothing, and stay. */
const TURNS = /[\u202a-\u202e\u2066-\u2069]/gu
/** A line break, and every other sign that is none. */
const BREAKS = /[\p{Cc}\p{Zl}\p{Zp}]+/gu

/**
 * A text of somebody else, such as a name, closed off: it stays on its line, and has its own direction and no say in that of the
 * words around it. These two signs work in plain text and in HTML. `<bdi>` would do the same, but Gmail and Outlook take it out
 * (caniemail.com, read on 2026-12-31).
 */
export const closedOff = (text: string) => `\u2068${text.replace(TURNS, '').replace(BREAKS, ' ')}\u2069`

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
