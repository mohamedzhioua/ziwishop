import { StandardSchemaValidationPipe, type PipeTransform } from '@nestjs/common'
import { z } from 'zod'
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

// A JSON Pointer (RFC 6901): each step begins with `/`, so `~` and `/` inside a name are written `~0` and `~1`.
const bodies = checkerThatNames((path) =>
  path.map((step) => `/${step.replaceAll('~', '~0').replaceAll('/', '~1')}`).join(''),
)

/** The one checker of what comes in: each parameter and each body of a route that names a schema goes through it. */
export const checkWithZod: PipeTransform = {
  transform: (value: unknown, metadata) => (metadata.type === 'body' ? bodies : parameters).transform(value, metadata),
}

const code = (code: FieldCode) => ({ error: code })

const missingOr = (otherwise: FieldCode) => ({
  error: ({ input }: { input?: unknown }): FieldCode => (input === undefined ? 'missing' : otherwise),
})

const wholeNumber = z.coerce.number(code('not-a-whole-number')).int(code('not-a-whole-number'))

export const language = z.enum(LANGUAGES, missingOr('unknown'))

/** A text that must be there. The spaces around it are taken away. */
export const text = (longest: number) =>
  z
    .string(missingOr('not-valid'))
    .trim()
    .min(1, code('missing'))
    .max(longest, code('too-long'))
    // PostgreSQL keeps no zero byte in a text.
    .refine((text) => !text.includes('\0'), code('not-valid'))

/** Which part of a list: the page, counted from 1, and how many are on it. */
export const page = {
  page: wholeNumber.min(1, code('too-small')).default(1),
  size: wholeNumber.min(1, code('too-small')).max(100, code('too-large')).default(24),
}
