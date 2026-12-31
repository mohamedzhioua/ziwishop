import { StandardSchemaValidationPipe, UnsupportedMediaTypeException, type PipeTransform } from '@nestjs/common'
import { z } from 'zod'
import { COUNTRIES, type Country } from './countries.js'
import { CURRENCIES } from './currencies.js'
import { LANGUAGES } from './languages.js'
import { FIELD_CODES, WrongValueException, type FieldCode } from './problem-details.js'

/** A checker that turns the path to a wrong value into the name of its field with `fieldAt`. */
const checkerThatNames = (fieldAt: (path: string[]) => string) =>
  new StandardSchemaValidationPipe({
    exceptionFactory: (issues) =>
      new WrongValueException(
        issues.map(({ path = [], message }) => ({
          field: fieldAt(path.map((part) => String(typeof part === 'object' ? part.key : part))),
          code: FIELD_CODES.find((code) => code === message) ?? 'not-valid',
        })),
      ),
  })

const parameters = checkerThatNames((path) => path.join('/'))

/** A JSON Pointer (RFC 6901): each step begins with `/`, so `~` and `/` inside a name are written `~0` and `~1`. */
export const jsonPointer = (path: (string | number)[]) =>
  path.map((step) => `/${String(step).replaceAll('~', '~0').replaceAll('/', '~1')}`).join('')

const bodies = checkerThatNames(jsonPointer)

/** The types of a body that is a picture. It arrives as its bytes (decision 0028). */
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** The type of a body that is a file with products. It arrives as its bytes too. */
export const PRODUCTS_FILE_TYPE = 'text/csv'

/** The one checker of what comes in: each parameter and each body of a route that names a schema goes through it. */
export const checkWithZod: PipeTransform = {
  transform(value: unknown, metadata) {
    if (metadata.type !== 'body') return parameters.transform(value, metadata)
    // Who names a schema for the body takes JSON, never the bytes of a file.
    if (metadata.schema && Buffer.isBuffer(value)) throw new UnsupportedMediaTypeException()
    return bodies.transform(value, metadata)
  },
}

/**
 * For a body whose rules hang on a parameter, such as the country: `@Body({ schema })` cannot know that one. It names every wrong
 * value at once, as for every other body. The route describes the body with `@ApiBody`.
 */
export const checkedBody = async <Schema extends z.ZodType>(schema: Schema, body: unknown) =>
  (await checkWithZod.transform(body, { type: 'body', schema })) as z.infer<Schema>

/** Gives a rule of a schema the code that says why a value is wrong. */
export const code = (code: FieldCode) => ({ error: code })

export const missingOr = (otherwise: FieldCode) => ({
  error: ({ input }: { input?: unknown }): FieldCode => (input === undefined ? 'missing' : otherwise),
})

// The longest lists in a body: more than any shop has. The prices of a save go to PostgreSQL in one statement, and it takes
// 65,535 values at a time: four for each price, three prices for each variant.
/** The colours of one product. */
export const MOST_COLOURS = 50
/** The variants of one colour. */
export const MOST_VARIANTS = 100
/** The sizes that all products share. */
export const MOST_SIZES = 200

const wholeNumber = z.coerce.number(code('not-a-whole-number')).int(code('not-a-whole-number'))

export const country = z.enum(Object.keys(COUNTRIES) as Country[], missingOr('unknown'))
export const language = z.enum(LANGUAGES, missingOr('unknown'))

/** PostgreSQL keeps no zero byte in a text. */
const canBeKept = (text: string) => !text.includes('\0')

const asTyped = (text: string) => text

/** The spaces around a text are taken away. `cleaned` takes away what else does not belong to it, before anything is checked. */
const anyText = (longest: number, isRight = canBeKept, cleaned = asTyped) =>
  z
    .string(missingOr('not-valid'))
    .overwrite(cleaned)
    .trim()
    .max(longest, code('too-long'))
    .refine(isRight, code('not-valid'))

/** A text that must be there. */
export const text = (longest: number) => anyText(longest).min(1, code('missing'))

const orNone = (text: z.ZodString) => text.nullable().transform((text) => text || null)

/** A text that may be missing: `null`, or an empty one, which becomes `null`. To leave it out is a mistake. */
export const textOrNone = (longest: number) => orNone(anyText(longest))

/**
 * No line break, no other control sign and no half of a letter: such a line goes onto a parcel and into an e-mail. The signs that
 * turn the direction are none of these: some names need them.
 */
const isOneLine = (text: string) => !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(text)

/** One line that somebody types, and that must be there. */
export const line = (longest: number) => anyText(longest, isOneLine).min(1, code('missing'))

/** Several lines that somebody types, and that must be there. No other control sign and no half of a letter. */
export const lines = (longest: number) =>
  anyText(
    longest,
    (text) => isOneLine(text.replace(/[\n\t]/g, ' ')),
    (text) => text.replace(/\r\n?/g, '\n'),
  ).min(1, code('missing'))

/** One that may be missing, as `textOrNone`. */
export const lineOrNone = (longest: number) => orNone(anyText(longest, isOneLine))

/**
 * Without the signs that nobody sees, such as those that turn the direction. A phone copies them together with a number or an
 * address, and with one of them inside no e-mail arrives. In a name they can have a meaning, so there they stay.
 */
const withoutUnseen = (text: string) => text.replace(/\p{Cf}/gu, '')

/** What somebody looks for. It may be missing, as `textOrNone`. */
export const searchText = orNone(anyText(100, canBeKept, withoutUnseen))

/** The number of a phone. It may be missing, as `textOrNone`. */
export const phoneNumber = orNone(anyText(30, isOneLine, withoutUnseen))

/** One address, and never a list of them. Whether an e-mail arrives there, only an e-mail can tell. */
export const emailAddress = anyText(
  254,
  (text) => isOneLine(text) && /^([^\s@,;<>]+@[^\s@,;<>]+)?$/.test(text),
  withoutUnseen,
).min(1, code('missing'))

/** A name has a letter or a digit: the address of a colour is made of them. Whether one is missing is another question. */
export const hasLetterOrDigit = (name: string | null) => !name || /[\p{L}\p{N}]/u.test(name)

/** The largest whole number of a column. PostgreSQL answers a larger one with an error. */
const LARGEST = 2 ** 31 - 1

/** A whole number. Without a largest one: any that its column can hold. */
export const wholeNumberFrom = (smallest: number, largest = LARGEST) =>
  z
    .number(missingOr('not-a-whole-number'))
    // This comes first and ends the check: zod takes no number above 2 ** 53 for a whole one.
    .max(largest, { ...code('too-large'), abort: true })
    .min(smallest, code('too-small'))
    .int(code('not-a-whole-number'))

/** The version that was opened. A save sends it back (decision 0029), and raises it by one: that one needs room too. */
export const version = wholeNumberFrom(1, LARGEST - 1)

/**
 * A price in one currency of the list: one coin of the smallest kind, or more. An answer says `null` where there is none, so
 * a body may say it too: then the amount is missing.
 */
export const price = z.object(
  {
    currency: z.enum(CURRENCIES, missingOr('unknown')),
    amount: wholeNumberFrom(1)
      .nullable()
      .refine((amount) => amount !== null, code('missing')),
  },
  missingOr('not-valid'),
)

/** One entry for each of the list, in any order. One that is left out was forgotten: what is stored is not thrown away. */
export const oneForEach =
  <Key extends string, Value extends string>(key: Key, list: readonly Value[]) =>
  (entries: Record<Key, Value>[]) =>
    entries.length === list.length && list.every((value) => entries.some((entry) => entry[key] === value))

/** A measure of a garment. `null`: nobody has measured it. To leave it out is a mistake. */
export const millimetres = wholeNumberFrom(1).nullable()

/** How many are on a page of a list when nobody asks for another number. */
export const PAGE_SIZE = 24

/** Which part of a list: the page, counted from 1, and how many are on it. */
export const page = {
  page: wholeNumber.min(1, code('too-small')).default(1),
  size: wholeNumber.min(1, code('too-small')).max(100, code('too-large')).default(PAGE_SIZE),
}
