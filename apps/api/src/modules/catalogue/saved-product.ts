import { z } from 'zod'
import { code, MOST_COLOURS, MOST_VARIANTS, oneForEach, price, textOrNone, version } from '../../check-values.js'
import { CURRENCIES } from '../../currencies.js'
import { sentPictures } from './colour-pictures.js'
import { factsBody, modelBody } from './facts.js'
import { areInEachLanguage, nameText } from './names.js'
import { variantCode } from './variant-code.js'

const productText = nameText.safeExtend({ description: textOrNone(5_000) })
const prices = z.array(price).refine(oneForEach('currency', CURRENCIES), code('not-valid'))

/** A new variant is for sale when nothing else is said. One that is stored says it: what is left out was forgotten. */
const variant = z
  .object({ id: z.uuid().optional(), sizeId: z.uuid(), code: variantCode, prices, forSale: z.boolean().optional() })
  .refine(({ id, forSale }) => !id || forSale !== undefined, { ...code('missing'), path: ['forSale'] })
  .transform(({ forSale = true, ...variant }) => ({ ...variant, forSale }))

const colour = z.object({
  id: z.uuid().optional(),
  texts: z.array(nameText).refine(areInEachLanguage, code('not-valid')),
  model: modelBody.optional(),
  variants: z.array(variant).max(MOST_VARIANTS, code('too-long')),
  // Only for a colour that has none. Left out of any other one, they were forgotten (409).
  pictures: sentPictures.optional(),
})
const texts = z.array(productText).refine(areInEachLanguage, code('not-valid'))
export const newProduct = z.object({ texts })
/** All that a save of a product carries. A file with products goes through it too. */
export const savedProduct = z.object({
  version,
  texts,
  colours: z.array(colour).max(MOST_COLOURS, code('too-long')),
  // These only for a product without any. Left out of the save of another one, they were forgotten (409). So is a model.
  categories: z.array(z.uuid()).optional(),
  collections: z.array(z.uuid()).optional(),
  facts: factsBody.optional(),
  sizeGuideId: z.uuid().nullable().optional(),
})
