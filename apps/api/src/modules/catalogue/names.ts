import { z } from 'zod'
import { code, hasLetterOrDigit, language, textOrNone } from '../../check-values.js'
import { LANGUAGES, MAIN_LANGUAGE, type Language } from '../../languages.js'

/** The name of a product, a colour or a category in one language. The main language must have one. */
export const nameText = z
  .object({ language, name: textOrNone(200).refine(hasLetterOrDigit, code('not-valid')) })
  .refine(({ language, name }) => language !== MAIN_LANGUAGE || name, { ...code('missing'), path: ['name'] })

/** One entry for each language, in any order. One that is left out was forgotten: its texts are not thrown away. */
export const areInEachLanguage = (texts: { language: Language }[]) =>
  texts.length === LANGUAGES.length && LANGUAGES.every((language) => texts.some((text) => text.language === language))
