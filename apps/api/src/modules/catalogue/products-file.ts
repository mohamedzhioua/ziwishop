import { CURRENCIES, type Currency } from '../../currencies.js'
import { LANGUAGES, type Language } from '../../languages.js'
import { stateOf } from './catalogue.service.js'
import { sharesOf } from './facts.repository.js'
import type { ProductInFile } from './products-file.repository.js'

// The columns of the file with all products, and how a value is written there. What each one means to whoever reads the file
// back: docs/reference/products-file.md.

type Colour = ProductInFile['colours'][number]

/** What one row is made from. A product without a colour, and a colour without a size, have a row as well. */
export interface Row {
  product: ProductInFile
  colour?: Colour
  variant?: Colour['variants'][number]
  /** By the currency. One that is missing has no price today. */
  prices?: Record<string, number>
  pieces?: number
}

/** What a spreadsheet puts between two cells, and in front of the decimals: that of the region of its computer. */
interface Signs {
  separator: ',' | ';'
  decimal: '.' | ','
}
/** We do not know the region, so the language of the admin stands for it. */
export const SIGNS: Record<Language, Signs> = {
  ar: { separator: ';', decimal: ',' },
  fr: { separator: ';', decimal: ',' },
  en: { separator: ',', decimal: '.' },
}

/** With this mark at its beginning the file is read as UTF-8. Without it Excel shows no Arabic. */
export const UTF8_MARK = '\ufeff'

/** Between the parts of one cell, such as two fibres. No code and no address has it. */
export const BETWEEN = ' | '

// The main language first, as a person reads it.
const languages = LANGUAGES.toReversed()

type Column = [name: string, cell: (row: Row, signs: Signs) => string | number | null | undefined]

const inEachLanguage = (name: string, textOf: (row: Row, language: Language) => string | null | undefined): Column[] =>
  languages.map((language) => [`${name}:${language}`, (row) => textCell(textOf(row, language))])

const nameIn = (texts: { language: string; name: string | null }[] | undefined, language: Language) =>
  texts?.find((text) => text.language === language)?.name

const fibres = ({ product }: Row, part: string) =>
  sharesOf(product.fabric, part)
    .map(({ fibre, percent }) => `${fibre} ${percent}`)
    .join(BETWEEN)

const COLUMNS: Column[] = [
  ['code', ({ variant }) => textCell(variant?.code)],
  ['product', ({ product }) => product.id],
  ['colour', ({ colour }) => colour?.id],
  ['size', ({ variant }) => textCell(variant?.size?.name)],
  ...inEachLanguage('name', ({ product }, language) => nameIn(product.texts, language)),
  ...inEachLanguage('colour_name', ({ colour }, language) => nameIn(colour?.texts, language)),
  ...inEachLanguage('description', ({ product }, language) => textOf(product, language)?.description),
  ...CURRENCIES.map((currency): Column => [
    `price_${currency}`,
    ({ prices }, { decimal }) => priceCell(prices?.[currency], currency, decimal),
  ]),
  ['pieces', ({ pieces }) => pieces],
  ['pieces_new', () => null],
  ['for_sale', ({ variant }) => variant && (variant.forSale ? 'yes' : 'no')],
  ['state', ({ product }) => stateOf(product)],
  ['categories', ({ product }) => textCell(addressesOf(product).join(BETWEEN))],
  ['fit', ({ product }) => product.fit],
  ['fabric', (row) => fibres(row, 'main')],
  ['lining', (row) => fibres(row, 'lining')],
  ...inEachLanguage('care', ({ product }, language) => textOf(product, language)?.care),
  ['origin', ({ product }) => product.origin],
  ['model_height', ({ colour }) => colour?.modelHeight],
  ['model_size', ({ colour }) => textCell(colour?.modelSize?.name)],
]

/** Every column that a file may have, in their order. */
export const COLUMN_NAMES = COLUMNS.map(([name]) => name)

/** The parts of such a cell. */
export const partsOf = (cell: string) =>
  cell
    .split(BETWEEN.trim())
    .map((part) => part.trim())
    .filter((part) => part !== '')

const textOf = ({ texts }: ProductInFile, language: Language) => texts.find((text) => text.language === language)

const addressesOf = ({ categories }: ProductInFile) =>
  categories.flatMap(({ category }) => category?.address ?? []).toSorted()

/** One line as RFC 4180 says: a cell with a separator, a quote or a line break in it stands in quotes. */
function lineOf(cells: string[], separator: string): string {
  const quoted = cells.map((cell) =>
    cell.includes(separator) || /["\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell,
  )
  return `${quoted.join(separator)}\r\n`
}

/** The names of the columns. */
export function headLine({ separator }: Signs): string {
  const names = COLUMNS.map(([name]) => name)
  return lineOf(names, separator)
}

export function lineFor(row: Row, signs: Signs): string {
  const cells = COLUMNS.map(([, cell]) => String(cell(row, signs) ?? ''))
  return lineOf(cells, signs.separator)
}

const decimals = new Map(
  CURRENCIES.map((currency) => {
    const { maximumFractionDigits } = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    return [currency, maximumFractionDigits!]
  }),
)

/** A price without a currency and without a sign for thousands: 59500 millimes are `59.500`. Its digits are only cut in two. */
function priceCell(amount: number | undefined, currency: Currency, decimal: string): string | undefined {
  if (amount === undefined) return undefined
  const behind = decimals.get(currency)!
  const digits = String(amount).padStart(behind + 1, '0')
  return digits.slice(0, -behind) + decimal + digits.slice(-behind)
}

/**
 * The same back: `59.5` are 59500 millimes. A spreadsheet takes away zeros at the end. Undefined: it cannot be read. A sign for
 * thousands is never guessed at: with `,` between the cells a comma in a price can be nothing else, and so can too many digits
 * behind the sign.
 */
export function amountFrom(price: string, currency: Currency, separator: string): number | undefined {
  const [, whole, behind = ''] = (separator === ',' ? /^(\d+)(?:\.(\d+))?$/ : /^(\d+)(?:[.,](\d+))?$/).exec(price) ?? []
  const digits = decimals.get(currency)!
  if (whole === undefined || behind.length > digits) return undefined
  return Number(whole + behind.padEnd(digits, '0'))
}

/** What a spreadsheet runs when a cell begins with it, and the mark itself: so the import can take one away from every text. */
const RUNS = /^[=+\-@\t\r\n']/

const withoutAccents = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

const months = ['en', 'fr'].flatMap((language) => {
  const names = new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' })
  return Array.from({ length: 12 }, (_, month) => withoutAccents(names.format(Date.UTC(2026, month))))
})

/** A month by its name, from its first three letters on. */
const isMonth = (word: string) => word.length > 2 && months.some((month) => month.startsWith(withoutAccents(word)))

/** Excel shows a longer number as 1,2346E+11, and writes that into the file when it keeps it. */
const PLAIN_NUMBER = /^(0|[1-9]\d{0,10})$/

/**
 * A text of staff. A spreadsheet reads some texts as something else, and then keeps that: the size 10-12 becomes the tenth of
 * December, the code 007 becomes 7. A `'` in front leaves a text as it is, and the import takes it away again.
 */
export function textCell(text: string | null | undefined): string {
  if (!text) return ''
  return RUNS.test(text) || looksLikeNumber(text) ? `'${text}` : text
}

/** What a cell of a file says: without the one mark that may stand in front, and with the line breaks of the shop. */
export const textFrom = (cell: string): string => cell.replace(/^'/, '').replaceAll('\r\n', '\n').trim()

function looksLikeNumber(text: string): boolean {
  if (!/\p{Nd}/u.test(text) || PLAIN_NUMBER.test(text)) return false
  const [word, another] = text.match(/\p{L}+/gu) ?? []
  if (word === undefined) return true
  // 1E5 is a number and 10 AM a time, but A1 is neither.
  const comesAfterDigit = /\p{Nd}/u.test(text.slice(0, text.indexOf(word)))
  return another === undefined && (isMonth(word) || (comesAfterDigit && /^(e|[ap]m?)$/i.test(word)))
}
