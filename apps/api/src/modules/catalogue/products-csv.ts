import { jsonPointer } from '../../check-values.js'
import { WrongValueException, type FieldCode, type WrongField } from '../../problem-details.js'
import { COLUMN_NAMES, textFrom } from './products-file.js'

/**
 * So many rows are read, the empty ones too. This many with a change in each product fit into the minute that the admin
 * waits, and 20 MB of tiny ones would stop the API for everybody (docs/reference/products-file.md).
 */
const MOST_ROWS = 12_000

/** Twice as many as there are columns. A line with so many is no line with a product, and nobody reads a list of its names. */
const MOST_CELLS = 2 * COLUMN_NAMES.length

/** Twice what the longest text of a product may have, so each of its letters can be a quote or a line break of two signs. */
export const LONGEST_CELL = 10_000

/** The field of a fault: `/4/price_GBP`. A row is counted as a spreadsheet does it, so the head is row 1. */
export const cellAt = (row: number, column?: string) => jsonPointer(column === undefined ? [row] : [row, column])

export class FileRow {
  constructor(
    readonly nth: number,
    private readonly cells: string[],
    private readonly places: ReadonlyMap<string, number>,
  ) {}

  /** What stands in this column, without the mark of the export. Undefined: the file has no such column. */
  cell(column: string): string | undefined {
    const place = this.places.get(column)
    // Excel may leave out the empty cells at the end of a line.
    return place === undefined ? undefined : textFrom(this.cells[place] ?? '')
  }

  /** The columns in which more letters stand than these. Nobody has to cut such a cell up to know it. */
  columnsAbove(letters: number): string[] {
    return [...this.places].filter(([, place]) => (this.cells[place]?.length ?? 0) > letters).map(([column]) => column)
  }

  /** Whether something stands behind the last column. */
  get isTooLong(): boolean {
    return this.cells.length > this.places.size && this.cells.slice(this.places.size).some((cell) => cell !== '')
  }
}

export interface ProductsCsv {
  separator: string
  rows: FileRow[]
}

const wrong = (field: string, code: FieldCode) => new WrongValueException([{ field, code }])
const noHead = () => wrong(cellAt(1, 'code'), 'missing')

/**
 * Reads a file that a spreadsheet or the shop itself has written. It says what is wrong with the file as a whole (400). What
 * stands in the cells is judged by whoever asks for them.
 */
export function readCsv(bytes: Buffer): ProductsCsv {
  const text = textOf(bytes)
  const separator = separatorOf(text)
  const lines = linesOf(text, separator)
  const places = placesOf(namesIn(lines.next().value ?? []))

  const rows: FileRow[] = []
  let nth = 1
  for (const cells of lines) {
    nth += 1
    // From here on nobody knows where a cell ends.
    if (cells === null) throw wrong(cellAt(nth), 'not-valid')
    if (nth > 1 + MOST_ROWS) throw wrong('', 'too-long')
    if (cells.some((cell) => cell !== '')) rows.push(new FileRow(nth, cells, places))
  }
  return { separator, rows }
}

function textOf(bytes: Buffer): string {
  try {
    // This takes the mark at the beginning away.
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw wrong('', 'not-utf-8')
  }
}

/**
 * The sign that parts the name `code` from the others. All names together are far shorter than one long cell, so it looks at
 * no more than that, and the head is read once.
 */
function separatorOf(text: string): string {
  const [head] = /^[^\r\n]*/.exec(text.slice(0, LONGEST_CELL))!
  const isBesideCode = (sign: string) => head.split(sign).some((name) => textFrom(name.replaceAll('"', '')) === 'code')
  const separator = [';', ','].find(isBesideCode)
  if (!separator) throw noHead()
  return separator
}

/** The names in the first line. */
function namesIn(head: string[]): string[] {
  const names = head.map(textFrom)
  return names.slice(0, names.findLastIndex((name) => name !== '') + 1)
}

/** Where each column stands. A name that the shop does not know is a mistake of whoever typed it, never passed over. */
function placesOf(names: string[]): Map<string, number> {
  if (!names.includes('code')) throw noHead()
  if (names.length === MOST_CELLS) throw wrong(cellAt(1), 'too-long')
  const faults = names.flatMap((name, at): WrongField[] => {
    const field = cellAt(1, name.slice(0, 100))
    if (!COLUMN_NAMES.includes(name)) return [{ field, code: 'unknown' }]
    return names.indexOf(name) === at ? [] : [{ field, code: 'taken' }]
  })
  if (faults.length > 0) throw new WrongValueException(faults)
  return new Map(names.map((name, at) => [name, at]))
}

/**
 * The cells of each line, as RFC 4180 writes them: one in quotes may hold the separator, a line break and `""`. Null: a quote
 * is not closed, or something stands behind it. Then it ends.
 */
function* linesOf(text: string, separator: string): Generator<string[] | null, undefined> {
  const end = new RegExp(`[${separator}\\r\\n]`, 'g')
  let at = 0
  while (at < text.length) {
    const cells: string[] = []
    do {
      // Behind a separator, or at the beginning of a line.
      if (cells.length > 0) at += 1
      let cell: string
      if (text[at] === '"') {
        const from = at + 1
        let quote = text.indexOf('"', from)
        // Of two quotes one belongs to the cell.
        while (quote !== -1 && text[quote + 1] === '"') quote = text.indexOf('"', quote + 2)
        if (quote === -1) return void (yield null)
        cell = text.slice(from, quote)
        // One that is longer is refused as it is. Only the addresses of categories may be, and they have no quotes.
        if (cell.length <= 2 * LONGEST_CELL) cell = cell.replaceAll('""', '"')
        at = quote + 1
      } else {
        end.lastIndex = at
        const until = end.test(text) ? end.lastIndex - 1 : text.length
        cell = text.slice(at, until)
        at = until
      }
      if (cells.length < MOST_CELLS) cells.push(cell)
      // What stands far behind the last column is only one more reason to refuse the line.
      else if (cell !== '') cells[MOST_CELLS - 1] = cell
    } while (text[at] === separator)

    if (text.startsWith('\r\n', at)) at += 2
    else if (text[at] === '\n' || text[at] === '\r') at += 1
    else if (at < text.length) return void (yield null)
    yield cells
  }
}
