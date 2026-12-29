import { z } from 'zod'
import { code, language, textOrNone } from '../../check-values.js'
import { LANGUAGES } from '../../languages.js'
import type { WrongField } from '../../problem-details.js'
import { areInEachLanguage } from './names.js'
import type { ColourPicture } from './picture-answers.js'
import type { StoredPicture } from './pictures.repository.js'

/** The pictures of a colour in a save of its product, in their order, each with what it shows. A text is no duty. */
export const sentPictures = z.array(
  z.object({
    id: z.uuid(),
    texts: z.array(z.object({ language, text: textOrNone(500) })).refine(areInEachLanguage, code('not-valid')),
  }),
)
export type SentPicture = z.infer<typeof sentPictures>[number]

/**
 * A picture comes and goes with a route of its own, never with a save. So a save names each one that its colour has, once,
 * and no other. When it names none at all they were forgotten: only a colour without a picture may leave them out.
 */
export function wrongPictures(
  sent: { id?: string; pictures?: SentPicture[] }[],
  stored: { id: string; pictures: StoredPicture[] }[],
): WrongField[] {
  return sent.flatMap<WrongField>(({ id, pictures }, at) => {
    const field = `/colours/${at}/pictures`
    const kept = stored.find((colour) => colour.id === id)?.pictures ?? []
    if (!pictures) return kept.length > 0 ? [{ field, code: 'missing' }] : []
    const ids = pictures.map(({ id }) => id)
    const areTheSame = ids.length === kept.length && kept.every(({ id }) => ids.includes(id))
    return areTheSame ? [] : [{ field, code: 'changed' }]
  })
}

/** The same ones for the page of the product. */
export const picturesInAllLanguages = (pictures: StoredPicture[]): ColourPicture[] =>
  pictures.map(({ id, width, height, texts }) => ({
    id,
    width,
    height,
    texts: LANGUAGES.map((language) => ({
      language,
      text: texts.find((row) => row.language === language)?.text ?? null,
    })),
  }))
