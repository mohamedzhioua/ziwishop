import { StandardSchemaValidationPipe } from '@nestjs/common'
import { z } from 'zod'
import { LANGUAGES } from './languages.js'
import { FIELD_CODES, WrongValueException, type FieldCode } from './problem-details.js'

/** The one checker of what comes in: each parameter of a route that names a schema goes through it. */
export const checkWithZod = new StandardSchemaValidationPipe({
  exceptionFactory: (issues) =>
    new WrongValueException(
      issues.map(({ path = [], message }) => ({
        field: path.map((part) => String(typeof part === 'object' ? part.key : part)).join('/'),
        code: FIELD_CODES.find((code) => code === message) ?? 'not-valid',
      })),
    ),
})

const code = (code: FieldCode) => ({ error: code })

const wholeNumber = z.coerce.number(code('not-a-whole-number')).int(code('not-a-whole-number'))

export const language = z.enum(LANGUAGES, {
  error: ({ input }): FieldCode => (input === undefined ? 'missing' : 'unknown'),
})

/** Which part of a list: the page, counted from 1, and how many are on it. */
export const page = {
  page: wholeNumber.min(1, code('too-small')).default(1),
  size: wholeNumber.min(1, code('too-small')).max(100, code('too-large')).default(24),
}
