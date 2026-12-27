import type { INestApplicationContext } from '@nestjs/common'
import { Database } from './database/database.js'
import { CatalogueService, type ColourTexts, type ProductTexts } from './modules/catalogue/catalogue.service.js'
import { PricingService } from './modules/pricing/pricing.service.js'

export interface NewProduct {
  texts: ProductTexts
  colours: { texts: ColourTexts; variants: { size: string; code: string; amount: number; currency?: string }[] }[]
}

const SIZES = ['XS', 'S', 'M', 'L', 'XL'].map((name, at) => ({ name, place: at + 1 }))

/** Writes a product through the two modules that own its rows, and shows it. All of it is kept, or nothing. */
export async function fillIn(app: INestApplicationContext, product: NewProduct): Promise<void> {
  const catalogue = app.get(CatalogueService, { strict: false })
  const pricing = app.get(PricingService, { strict: false })
  const variants = product.colours.flatMap((colour) => colour.variants)
  const now = new Date()

  await app.get(Database, { strict: false }).client.transaction(async (tx) => {
    await catalogue.addSizes(SIZES, tx)
    const { id, variantIds } = await catalogue.addProduct(product.texts, product.colours, tx)
    const prices = variants.map(({ amount, currency = pricing.currency }, at) => ({
      variantId: variantIds[at]!,
      amount,
      currency,
    }))
    await pricing.setPrices(prices, now, tx)
    await catalogue.show(id, now, tx)
  })
}

/** The same product with a word in its names and codes, so that it can be filled in once more, at new addresses. */
export function withWord(product: NewProduct, word: string): NewProduct {
  const texts = Object.entries(product.texts).map(([language, text]) => [
    language,
    text.name ? { ...text, name: `${text.name} ${word}` } : text,
  ])
  return {
    texts: Object.fromEntries(texts) as ProductTexts,
    colours: product.colours.map((colour) => ({
      ...colour,
      variants: colour.variants.map((variant) => ({ ...variant, code: `${variant.code}-${word}` })),
    })),
  }
}

/** Two colours in three sizes. The large one costs more. */
export const firstProduct: NewProduct = {
  texts: {
    en: { name: 'Merino crew-neck', description: 'A fine knit in merino wool, with a round neck.' },
    fr: { name: 'Pull col rond en mérinos', description: 'Une maille fine en laine mérinos, à col rond.' },
    ar: { name: 'كنزة ميرينو بياقة مستديرة', description: 'حياكة ناعمة من صوف الميرينو بياقة مستديرة.' },
  },
  colours: [
    {
      texts: { en: { name: 'Navy' }, fr: { name: 'Bleu marine' }, ar: { name: 'كحلي' } },
      variants: [
        { size: 'S', code: 'MERINO-NAVY-S', amount: 5900 },
        { size: 'M', code: 'MERINO-NAVY-M', amount: 5900 },
        { size: 'L', code: 'MERINO-NAVY-L', amount: 6400 },
      ],
    },
    {
      texts: { en: { name: 'Sand' }, fr: { name: 'Sable' }, ar: { name: 'رملي' } },
      variants: [
        { size: 'S', code: 'MERINO-SAND-S', amount: 5900 },
        { size: 'M', code: 'MERINO-SAND-M', amount: 5900 },
        { size: 'L', code: 'MERINO-SAND-L', amount: 6400 },
      ],
    },
  ],
}

/** For the tests: one price for all, an address with Arabic letters, and no French text. */
export const secondProduct: NewProduct = {
  texts: { en: { name: 'Kaftan قفطان', description: 'A long cotton kaftan.' }, ar: { name: 'قفطان' } },
  colours: [
    {
      texts: { en: { name: 'White' }, ar: { name: 'أبيض' } },
      variants: [
        { size: 'S', code: 'KAFTAN-WHITE-S', amount: 8900 },
        { size: 'M', code: 'KAFTAN-WHITE-M', amount: 8900 },
      ],
    },
  ],
}
