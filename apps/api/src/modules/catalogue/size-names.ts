import { z } from 'zod'
import { code, hasLetterOrDigit, language, text, textOrNone } from '../../check-values.js'
import { LANGUAGES, type Language } from '../../languages.js'
import type { WrongField } from '../../problem-details.js'
import { areInEachLanguage } from './names.js'

const LONGEST = 20

/** The name of a size that holds in every language without one of its own, such as M or 42. */
export const sharedName = text(LONGEST).refine(hasLetterOrDigit, code('not-valid'))

const oneText = z.object({ language, name: textOrNone(LONGEST).refine(hasLetterOrDigit, code('not-valid')) })
/** The names that a size may have in each language, such as "One size". None has to be there. */
export const sizeTexts = z.array(oneText).refine(areInEachLanguage, code('not-valid'))

export interface SentSize {
  id?: string
  version?: number
  name: string
  texts?: { language: Language; name: string | null }[]
}
type StoredSize = { id: string; name: string; texts: { language: string; name: string | null }[] }

/** Two names of sizes that differ only in capitals are one name. */
export const withoutCapitals = (name: string) => name.toLowerCase()

/** The name that a size has in this language alone. Null: its shared one holds there. */
const ownName = ({ texts }: Pick<StoredSize, 'texts'>, language: Language) =>
  texts.find((text) => text.language === language)?.name || null

/**
 * What is wrong with the names in each language. No two sizes look the same in one, whether a name there is their own or the
 * shared one. And a save that does not speak of the names of a size has forgotten them: it may not empty them.
 */
export function wrongTexts(sent: SentSize[], stored: StoredSize[]): WrongField[] {
  const forgotten = sent.flatMap(({ id, texts }, at) => {
    const hasSome = stored.find((size) => size.id === id)?.texts.some(({ name }) => name)
    return !texts && hasSome ? [{ field: `/sizes/${at}/texts`, code: 'missing' as const }] : []
  })
  const others = stored.filter(({ id }) => !sent.some((size) => size.id === id))
  const taken = LANGUAGES.flatMap((language) => {
    const named = sent.map(({ name, texts = [] }) => ({ name, own: ownName({ texts }, language) }))
    const names = new Set([
      ...others.map((size) => withoutCapitals(ownName(size, language) ?? size.name)),
      ...named.filter(({ own }) => !own).map(({ name }) => withoutCapitals(name)),
    ])
    return named.flatMap(({ own }, at) => {
      if (!own) return []
      const isTaken = names.has(withoutCapitals(own))
      names.add(withoutCapitals(own))
      const nth = sent[at]!.texts!.findIndex((text) => text.language === language)
      return isTaken ? [{ field: `/sizes/${at}/texts/${nth}/name`, code: 'taken' as const }] : []
    })
  })
  return [...forgotten, ...taken]
}
