import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { jsonPointer } from '../../check-values.js'
import { CURRENCIES } from '../../currencies.js'
import { LANGUAGES } from '../../languages.js'
import type { FieldCode, WrongField } from '../../problem-details.js'
import { pieces as piecesFrom } from '../stock/pieces.js'
import type { AdminProduct, ColourText, ProductText, VariantPrice } from './answers.js'
import type { ColourPicture } from './picture-answers.js'
import type { AdminFacts, Fit, Share } from './facts-answers.js'
import type { Model } from './facts.js'
import { cellAt, type FileRow, type ProductsCsv } from './products-csv.js'
import { amountFrom, partsOf } from './products-file.js'
import { withoutCapitals } from './size-names.js'
import { variantCode } from './variant-code.js'

// What a file with products says, put over what the shop has. Nothing here asks the database or writes to it. The columns:
// docs/reference/products-file.md.

/** Every fault of a file, each cell once: the first reason is the one closest to what somebody typed. */
export class Faults {
  private readonly codes = new Map<string, { code: FieldCode; nth: number }>()

  say(row: FileRow | undefined, column: string | undefined, code: FieldCode) {
    const nth = row?.nth ?? 1
    this.sayAt(cellAt(nth, column), code, nth)
  }

  /** Without a row: that of a variant that no row names. It comes at the end. */
  sayAt(field: string, code: FieldCode, nth = Number.MAX_SAFE_INTEGER) {
    if (!this.codes.has(field)) this.codes.set(field, { code, nth })
  }

  /** From the first row to the last one. */
  get all(): WrongField[] {
    return [...this.codes].toSorted(([, a], [, b]) => a.nth - b.nth).map(([field, { code }]) => ({ field, code }))
  }
}

// ---- Which rows belong together ----

/** Where a variant that has a code stands. */
export interface Place {
  id: string
  colourId: string
  productId: string
}
interface PlacedRow {
  row: FileRow
  /** The id of a colour, or a word for a new one. Undefined: the row speaks of the product alone. */
  colour?: string
  /** The code as it is kept. Undefined: the row names no variant. */
  code?: string
  variantId?: string
}
export interface ProductInCsv {
  /** Undefined: it is new. */
  id?: string
  rows: PlacedRow[]
}

const isId = (word: string) => z.uuid().safeParse(word).success

/**
 * The rows that can be read, each with its code. Undefined: it has none. A cell with more letters than `longest` is refused
 * before anybody cuts it up.
 */
export function codesIn({ rows }: ProductsCsv, longest: number, faults: Faults): Map<FileRow, string | undefined> {
  const codes = new Map<FileRow, string | undefined>()
  const first = new Map<string, FileRow>()
  for (const row of rows) {
    if (row.isTooLong) {
      faults.say(row, undefined, 'too-long')
      continue
    }
    const tooLong = row.columnsAbove(longest)
    for (const column of tooLong) faults.say(row, column, 'too-long')
    if (tooLong.length > 0) continue
    const cell = row.cell('code')
    if (!cell) {
      codes.set(row, undefined)
      continue
    }
    const { data: code, error } = variantCode.safeParse(cell)
    if (code === undefined) {
      faults.say(row, 'code', error.issues[0]!.message as FieldCode)
      continue
    }
    const other = first.get(code)
    if (other) {
      faults.say(other, 'code', 'taken')
      faults.say(row, 'code', 'taken')
      continue
    }
    first.set(code, row)
    codes.set(row, code)
  }
  return codes
}

/**
 * The products of a file with their rows. The code is the key: a variant that is there says which product and which colour a
 * row means, and so what a word means that stands there in place of an id. For what is new, rows with one word belong together.
 */
export function productsIn(
  codes: ReadonlyMap<FileRow, string | undefined>,
  places: ReadonlyMap<string, Place>,
  faults: Faults,
): ProductInCsv[] {
  const words = new Map<string, string>()
  /** What the word or the id in this column stands for, when the code of the row says it. */
  const learn = (row: FileRow, column: 'product' | 'colour', key: string, id: string) => {
    const word = row.cell(column)
    if (!word) return
    const meant = isId(word) ? word.toLowerCase() : (words.get(key + word) ?? id)
    if (meant === id) words.set(key + word, id)
    else faults.say(row, column, 'differs')
  }
  for (const [row, code = ''] of codes) {
    const place = places.get(code)
    if (!place) continue
    learn(row, 'product', '', place.productId)
    learn(row, 'colour', place.productId, place.colourId)
  }

  const products = new Map<string, ProductInCsv>()
  for (const [row, code] of codes) {
    const place = places.get(code ?? '')
    const word = row.cell('product')
    if (!place && !word) {
      // A file with codes and prices alone names nothing new: this code was meant to be there.
      if (word === undefined && code !== undefined) faults.say(row, 'code', 'unknown')
      else faults.say(row, 'product', 'missing')
      continue
    }
    const id = place?.productId ?? words.get(word!) ?? (isId(word!) ? word!.toLowerCase() : undefined)
    const product = products.get(id ?? word!) ?? { id, rows: [] }
    products.set(id ?? word!, product)

    const colour = place?.colourId ?? row.cell('colour')
    product.rows.push({
      row,
      code,
      variantId: place?.id,
      colour: colour && ((id && words.get(id + colour)) ?? (isId(colour) ? colour.toLowerCase() : colour)),
    })
  }
  return [...products.values()]
}

// ---- One product ----

interface DraftVariant {
  id?: string
  sizeId?: string
  code: string
  prices: VariantPrice[]
  forSale: boolean
}
interface DraftColour {
  id?: string
  texts: ColourText[]
  variants: DraftVariant[]
  pictures?: ColourPicture[]
  model: Model
}
/** What the form of a product would send: what is stored, or nothing yet, with the values of the file over it. */
export interface Draft {
  version: number
  texts: ProductText[]
  colours: DraftColour[]
  categories: string[]
  /** The file has no column for them, so they go back as they are: a save without them would have forgotten them. */
  collections: string[]
  facts: AdminFacts
  sizeGuideId: string | null
}
/** A number of pieces that the file sets, and that is not there yet. `seen` is the one that stood in it before. */
export interface Count {
  row: FileRow
  code: string
  seen: number
  pieces: number
}
/** What the words of a file stand for. */
export interface Lists {
  /** The id of a size by its name, without capitals. */
  sizes: ReadonlyMap<string, string>
  /** The id of a category by its address. */
  categories: ReadonlyMap<string, string>
}

/** What a save of this product carries, in a copy of its own. */
const draftOf = ({ version, texts, colours, categories, collections, facts, sizeGuideId }: AdminProduct): Draft =>
  structuredClone({ version, texts, colours, categories, collections, facts, sizeGuideId })

const nothingYet = (): Draft => ({
  version: 1,
  texts: LANGUAGES.map((language) => ({ language, name: null, description: null })),
  colours: [],
  categories: [],
  collections: [],
  facts: {
    fit: null,
    fabric: [],
    lining: [],
    care: LANGUAGES.map((language) => ({ language, text: null })),
    origin: null,
  },
  sizeGuideId: null,
})

/** These columns speak of a variant, so a row without a code has nothing in them. */
const OF_A_VARIANT = ['size', ...CURRENCIES.map((currency) => `price_${currency}`), 'pieces_new', 'for_sale']

/** Puts the rows of one product over it. A column that the file does not have leaves everything as it is. */
export class ProductOver {
  readonly draft: Draft
  readonly counts: Count[] = []
  private readonly before: Draft | null
  /** How many pieces each variant has now. */
  private readonly stock: ReadonlyMap<string, number>
  private readonly rowOf = new Map<DraftColour | DraftVariant, FileRow>()

  constructor(
    stored: AdminProduct | null,
    private readonly rows: PlacedRow[],
    private readonly lists: Lists,
    private readonly separator: string,
    private readonly faults: Faults,
  ) {
    this.before = stored && draftOf(stored)
    this.stock = new Map(stored?.stock.map(({ variantId, pieces }) => [variantId, pieces]))
    this.draft = this.before ? structuredClone(this.before) : nothingYet()
    if (!stored) this.askForCode(rows)
    this.putProduct()
    const colours = new Map<string, PlacedRow[]>()
    for (const placed of rows) {
      if (placed.colour) colours.set(placed.colour, [...(colours.get(placed.colour) ?? []), placed])
      else if (placed.code !== undefined) faults.say(placed.row, 'colour', 'missing')
      if (placed.code !== undefined) continue
      if (OF_A_VARIANT.some((column) => placed.row.cell(column))) faults.say(placed.row, 'code', 'missing')
    }
    for (const [colour, rows] of colours) this.putColour(colour, rows)
  }

  /** Whether the file says anything that is not there already. A new product always does. */
  get isChanged(): boolean {
    return !isDeepStrictEqual(this.draft, this.before)
  }

  get newVariants(): number {
    return this.draft.colours.flatMap(({ variants }) => variants).filter(({ id }) => id === undefined).length
  }

  /** Each price that is another one than now: of one size, in one currency. Those of a new size are new, and not changed. */
  get changedPrices(): number {
    const variantsOf = (draft: Draft | null) => draft?.colours.flatMap(({ variants }) => variants) ?? []
    const before = new Map(variantsOf(this.before).map(({ id, prices }) => [id, prices]))
    return variantsOf(this.draft).flatMap(({ id, prices }) => {
      const old = id === undefined ? undefined : before.get(id)
      // Both are copies of one list, so a currency has the same place in each.
      return old ? prices.filter(({ amount }, at) => amount !== old[at]!.amount) : []
    }).length
  }

  /** Only a code finds something again. Without one the same file would make it a second time. */
  private askForCode(rows: PlacedRow[]) {
    if (rows.every(({ code }) => code === undefined)) this.faults.say(rows[0]!.row, 'code', 'missing')
  }

  private putProduct() {
    const { texts, facts } = this.draft
    for (const text of texts) {
      this.putText(text, 'name', this.agreed(`name:${text.language}`))
      this.putText(text, 'description', this.agreed(`description:${text.language}`))
    }
    const categories = this.agreed('categories')
    if (categories !== undefined) {
      const known = partsOf(categories).map((address) => this.lists.categories.get(address))
      if (known.includes(undefined)) this.faults.say(this.rows[0]!.row, 'categories', 'unknown')
      const ids = known.filter((id) => id !== undefined)
      if (!haveTheSame(ids, this.draft.categories)) this.draft.categories = [...new Set(ids)]
    }
    const fit = this.agreed('fit')
    // Whether there is such a fit, the check of the form says.
    if (fit !== undefined) facts.fit = (fit || null) as Fit | null
    this.putShares('fabric')
    this.putShares('lining')
    for (const care of facts.care) this.putText(care, 'text', this.agreed(`care:${care.language}`))
    const origin = this.agreed('origin')
    if (origin !== undefined) facts.origin = origin || null
  }

  private putShares(part: 'fabric' | 'lining') {
    const cell = this.agreed(part)
    if (cell === undefined) return
    const shares = partsOf(cell).map((share): Share | null => {
      const [, fibre, percent] = /^(\S+) +(\d+)$/.exec(share) ?? []
      return fibre === undefined ? null : { fibre, percent: Number(percent) }
    })
    if (shares.includes(null)) return this.faults.say(this.rows[0]!.row, part, 'not-valid')
    const inWords = (shares: (Share | null)[]) => shares.map((share) => `${share!.fibre} ${share!.percent}`)
    if (!haveTheSame(inWords(shares), inWords(this.draft.facts[part]))) this.draft.facts[part] = shares as Share[]
  }

  private putColour(key: string, rows: PlacedRow[]) {
    const { row } = rows[0]!
    const isStored = isId(key)
    let colour = isStored ? this.draft.colours.find(({ id }) => id === key) : undefined
    if (!colour) {
      if (isStored) return this.faults.say(row, 'colour', 'unknown')
      this.askForCode(rows)
      colour = { texts: LANGUAGES.map((language) => ({ language, name: null })), variants: [], model: null }
      this.draft.colours.push(colour)
    }
    this.rowOf.set(colour, row)
    for (const text of colour.texts) this.putText(text, 'name', this.agreed(`colour_name:${text.language}`, rows))
    this.putModel(colour, rows)
    for (const placed of rows) if (placed.code !== undefined) this.putVariant(colour, placed, placed.code)
  }

  private putModel(colour: DraftColour, rows: PlacedRow[]) {
    const { row } = rows[0]!
    const [tall, name] = [this.agreed('model_height', rows), this.agreed('model_size', rows)]
    if (tall === undefined && name === undefined) return
    let { height = null, sizeId = null } = colour.model ?? {}
    if (tall !== undefined) height = tall === '' ? null : this.wholeNumber(row, 'model_height', tall)
    if (name !== undefined) sizeId = name === '' ? null : this.sizeId(row, 'model_size', name)
    colour.model = height === null && sizeId === null ? null : ({ height, sizeId } as Model)
  }

  private putVariant(colour: DraftColour, { row, variantId }: PlacedRow, code: string) {
    let variant = variantId === undefined ? undefined : colour.variants.find(({ id }) => id === variantId)
    const isNew = variant === undefined
    const size = row.cell('size')
    if (!variant) {
      const prices = CURRENCIES.map((currency) => ({ currency, amount: null }))
      variant = { sizeId: this.sizeId(row, 'size', size ?? '') ?? undefined, code, prices, forSale: true }
      colour.variants.push(variant)
    } else if (size !== undefined && this.lists.sizes.get(withoutCapitals(size)) !== variant.sizeId) {
      // A variant never changes its size. Another size is another variant, with a code of its own.
      this.faults.say(row, 'size', size === '' ? 'missing' : 'differs')
    }
    this.rowOf.set(variant, row)

    for (const price of variant.prices) {
      const column = `price_${price.currency}`
      const cell = row.cell(column)
      if (cell === undefined) continue
      const amount = cell === '' ? null : amountFrom(cell, price.currency, this.separator)
      if (amount === undefined) this.faults.say(row, column, 'not-valid')
      else price.amount = amount
    }

    const forSale = row.cell('for_sale')?.toLowerCase()
    if (forSale === 'yes' || forSale === 'no') variant.forSale = forSale === 'yes'
    else if (forSale) this.faults.say(row, 'for_sale', 'unknown')
    // An empty one stands for `yes`, as in the row of a new variant. It never brings back what is no longer sold.
    else if (forSale === '' && !variant.forSale) this.faults.say(row, 'for_sale', 'missing')

    const counted = row.cell('pieces_new')
    if (!counted) return
    const pieces = this.pieces(row, 'pieces_new', counted)
    const there = this.stock.get(variant.id ?? '') ?? 0
    // A number that is there already came with the same file a moment ago. That is no fault, and no change.
    if (pieces === null || pieces === there) return
    // A new variant has none yet, whatever stands in the row that somebody copied.
    const seen = isNew ? 0 : this.pieces(row, 'pieces', row.cell('pieces') ?? '')
    if (seen === null) return
    // Some were sold since the file was made. When that happens from here on, the stock itself refuses it.
    if (seen !== there) this.faults.say(row, 'pieces', 'changed')
    this.counts.push({ row, code, seen, pieces })
  }

  // ---- What a cell says ----

  /**
   * What the rows of a product, or of one colour, say in this column. They have to say the same: which one is meant, nobody
   * can know. What most of them say is taken for right, so the row that somebody changed is the one that is named.
   */
  private agreed(column: string, rows = this.rows): string | undefined {
    const cells = rows.map(({ row }) => row.cell(column))
    if (cells.every((cell) => cell === cells[0])) return cells[0]
    const times = new Map<string | undefined, number>()
    for (const cell of cells) times.set(cell, (times.get(cell) ?? 0) + 1)
    const [[most]] = [...times].toSorted(([, a], [, b]) => b - a) as [[string, number]]
    for (const { row } of rows) if (row.cell(column) !== most) this.faults.say(row, column, 'differs')
    return most
  }

  /** An empty cell empties a text. */
  private putText<Field extends string>(texts: Record<Field, string | null>, field: Field, cell: string | undefined) {
    // A spreadsheet writes its own line breaks. They are no change.
    if (cell !== undefined && cell !== (texts[field] ?? '').replaceAll('\r\n', '\n')) texts[field] = cell || null
  }

  private wholeNumber(row: FileRow, column: string, cell: string): number | null {
    if (/^\d+$/.test(cell)) return Number(cell)
    this.faults.say(row, column, cell === '' ? 'missing' : 'not-a-whole-number')
    return null
  }

  private pieces(row: FileRow, column: string, cell: string): number | null {
    const number = this.wholeNumber(row, column, cell)
    if (number === null) return null
    const { error } = piecesFrom(0).safeParse(number)
    if (error) this.faults.say(row, column, error.issues[0]!.message as FieldCode)
    return error ? null : number
  }

  private sizeId(row: FileRow, column: string, name: string): string | null {
    const id = this.lists.sizes.get(withoutCapitals(name))
    if (id === undefined) this.faults.say(row, column, name === '' ? 'missing' : 'unknown')
    return id ?? null
  }

  // ---- Where a fault of the form stands in the file ----

  /** The form names a value by its path in a save, such as `/colours/0/variants/3/code`. This says it by its row and column. */
  sayAgain({ field, code }: WrongField) {
    const [part, at, ofColour, nth, ofVariant, price] = field.split('/').slice(1) as (string | undefined)[]
    const { texts, facts, colours } = this.draft
    const first = this.rows[0]!.row
    if (part === 'texts') return this.faults.say(first, `${ofColour ?? 'name'}:${texts[Number(at)]?.language}`, code)
    if (part === 'categories') return this.faults.say(first, 'categories', code)
    if (part === 'facts') {
      const column = at === 'care' ? `care:${facts.care[Number(ofColour)]?.language}` : (at ?? 'fit')
      return this.faults.say(first, column, code)
    }
    const colour = part === 'colours' ? colours[Number(at ?? NaN)] : undefined
    // What the file does not speak of, such as the version: somebody else changed it a moment ago.
    if (!colour) return this.faults.say(first, part === 'colours' ? 'colour' : 'product', code)

    const row = this.rowOf.get(colour) ?? first
    if (ofColour === 'texts') {
      return this.faults.say(row, `colour_name:${colour.texts[Number(nth)]?.language}`, code)
    }
    if (ofColour === 'model') return this.faults.say(row, nth === 'sizeId' ? 'model_size' : 'model_height', code)
    const variant = ofColour === 'variants' ? colour.variants[Number(nth ?? NaN)] : undefined
    if (!variant) return this.faults.say(row, ofColour === 'variants' ? 'size' : 'colour', code)

    const columns: Record<string, string> = { sizeId: 'size', forSale: 'for_sale' }
    const column =
      ofVariant === 'prices' ? `price_${variant.prices[Number(price)]?.currency}` : (columns[ofVariant ?? ''] ?? 'code')
    const own = this.rowOf.get(variant)
    if (own) this.faults.say(own, column, code)
    // The form asks for all of a product, also for what no row names. Then the code says which variant it is.
    else this.faults.sayAt(jsonPointer(['variants', variant.code, column]), code)
  }
}

const haveTheSame = (some: string[], others: string[]) => {
  const known = new Set(others)
  return some.length === others.length && new Set(some).size === known.size && some.every((one) => known.has(one))
}
