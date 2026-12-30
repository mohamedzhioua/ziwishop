import { z } from 'zod'
import { code, language, missingOr, text, textOrNone, wholeNumberFrom } from '../../check-values.js'
import { LANGUAGES, type Language } from '../../languages.js'
import type { FieldCode, WrongField } from '../../problem-details.js'
import { FITS, type AdminFacts, type FactChoices, type Fit, type ShopFacts } from './facts-answers.js'
import type { StoredFacts } from './facts.repository.js'
import { fibreCodes, fibreName } from './fibres.js'
import { areInEachLanguage } from './names.js'
import { originCodes, originName } from './origins.js'

// ---- What a save may say ----

// A form sends `null` for what nobody has given yet. Then it is missing.
const share = z.object({
  fibre: text(40).refine((fibre) => !fibre || fibreCodes.includes(fibre), code('unknown')),
  percent: wholeNumberFrom(1, 100)
    .nullable()
    .refine((percent) => percent !== null, code('missing')),
})

// A list with more shares than there are fibres names some fibre twice.
const shareList = z
  .array(share, missingOr('not-valid'))
  // This ends the check: what follows compares each share with each.
  .max(fibreCodes.length, { ...code('too-long'), abort: true })
/** What one part of a product is made of: nothing said yet, or each fibre once and all their shares together 100. */
const shares = shareList.superRefine((shares, context) => {
  const say = (code: FieldCode, ...path: (string | number)[]) =>
    context.addIssue({ code: 'custom', message: code, path })
  const fibres = shares.map(({ fibre }) => fibre)
  for (const [at, fibre] of fibres.entries()) {
    if (fibre && fibres.indexOf(fibre) !== at) say('taken', at, 'fibre')
  }
  // A share that is wrong itself has its own reason, and a sum with it says nothing.
  const percents = shares.map(({ percent }) => percent)
  const areShares = percents.every((percent) => Number.isInteger(percent) && percent >= 1 && percent <= 100)
  if (shares.length > 0 && areShares && percents.reduce((sum, percent) => sum + percent) !== 100) say('not-100-percent')
})

/** All facts of a product. Each may be empty, but one that is left out was forgotten. */
export const factsBody = z.object({
  // A list of words that may also be null loses the null in the types of the API client. So the contract says a text.
  fit: z
    .string(missingOr('not-valid'))
    .refine((fit): fit is Fit => FITS.some((one) => one === fit), code('unknown'))
    .nullable(),
  fabric: shares,
  lining: shares,
  care: z
    .array(z.object({ language, text: textOrNone(1_000) }), missingOr('not-valid'))
    .refine(areInEachLanguage, code('not-valid')),
  origin: z
    .string(missingOr('not-valid'))
    .refine((origin) => originCodes.includes(origin), code('unknown'))
    .nullable(),
})
export type SentFacts = z.infer<typeof factsBody>

/** The person who wears a colour in its pictures. The height is in centimetres. */
export const modelBody = z
  .object({
    height: wholeNumberFrom(50, 250)
      .nullable()
      .refine((height) => height !== null, code('missing')),
    sizeId: z
      .uuid(missingOr('not-valid'))
      .nullable()
      .refine((sizeId) => sizeId !== null, code('missing')),
  })
  .nullable()
export type Model = z.infer<typeof modelBody>

const isEmpty = ({ fit, origin, fabric, lining, care }: StoredFacts) =>
  fit === null && origin === null && fabric.length + lining.length + care.size === 0

/**
 * What the shop refuses in the facts of a save. A save that does not speak of facts, or of the model of a colour, has
 * forgotten them, and it may not empty them. `sizes` are the ids in the shared list.
 */
export function wrongFacts(
  sent: { facts?: SentFacts; colours: { id?: string; model?: Model }[] },
  stored: StoredFacts,
  sizes: Set<string>,
): WrongField[] {
  const wrong: WrongField[] = []
  if (!sent.facts && !isEmpty(stored)) wrong.push({ field: '/facts', code: 'missing' })
  for (const [at, { id, model }] of sent.colours.entries()) {
    if (model === undefined && id && stored.models.has(id)) {
      wrong.push({ field: `/colours/${at}/model`, code: 'missing' })
    }
    if (model && !sizes.has(model.sizeId)) wrong.push({ field: `/colours/${at}/model/sizeId`, code: 'unknown' })
  }
  return wrong
}

// ---- What the two fronts are told ----

/** The model of a colour as a save brings it. */
export function modelOf({ models }: StoredFacts, colourId: string): Model {
  const model = models.get(colourId)
  return model ? { height: model.height, sizeId: model.sizeId } : null
}

export const adminFacts = ({ fit, fabric, lining, care, origin }: StoredFacts): AdminFacts => ({
  fit,
  fabric,
  lining,
  care: LANGUAGES.map((language) => ({ language, text: care.get(language) ?? null })),
  origin,
})

/** The facts in one language. `care` comes from the caller, who reads every text of the product. */
export function shopFacts(
  { fit, fabric, lining, origin }: StoredFacts,
  care: string | null,
  language: Language,
): ShopFacts {
  const named = (shares: StoredFacts['fabric']) =>
    shares.map(({ fibre, percent }) => ({ name: fibreName(fibre, language), percent }))
  return {
    fit,
    fabric: named(fabric),
    lining: named(lining),
    care,
    origin: origin && originName(origin, language),
  }
}

const choicesOf = (codes: string[], nameOf: (code: string, language: Language) => string) =>
  codes.map((code) => ({ code, names: LANGUAGES.map((language) => ({ language, name: nameOf(code, language) })) }))

/** What staff choose from. It is the same until the next version of the program. */
export const factChoices: FactChoices = {
  fibres: choicesOf(fibreCodes, fibreName),
  countries: choicesOf(originCodes, originName),
}
