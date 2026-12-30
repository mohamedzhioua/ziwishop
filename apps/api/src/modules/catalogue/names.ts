import { z } from 'zod'
import { code, hasLetterOrDigit, language, oneForEach, textOrNone } from '../../check-values.js'
import { LANGUAGES, MAIN_LANGUAGE } from '../../languages.js'

/** The name of a product, a colour, a category or a collection in one language. The main language must have one. */
export const nameText = z
  .object({ language, name: textOrNone(200).refine(hasLetterOrDigit, code('not-valid')) })
  .refine(({ language, name }) => language !== MAIN_LANGUAGE || name, { ...code('missing'), path: ['name'] })

export const areInEachLanguage = oneForEach('language', LANGUAGES)
