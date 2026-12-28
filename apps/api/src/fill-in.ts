import type { INestApplicationContext } from '@nestjs/common'
import type { Currency } from './currencies.js'
import { Database } from './database/database.js'
import { CatalogueService, type ColourTexts, type ProductTexts } from './modules/catalogue/catalogue.service.js'
import { PricingService } from './modules/pricing/pricing.service.js'
import { StockService } from './modules/stock/stock.service.js'

export interface NewProduct {
  texts: ProductTexts
  colours: { texts: ColourTexts; variants: { size: string; code: string; prices: Record<Currency, number> }[] }[]
}

const SIZES = ['XS', 'S', 'M', 'L', 'XL'].map((name, at) => ({ name, place: at + 1 }))

/**
 * Writes a product through the modules that own its rows, and shows it, with so many pieces of each variant. All of it is kept,
 * or nothing. A test that counts pieces begins with none.
 */
export async function fillIn(app: INestApplicationContext, product: NewProduct, pieces = 0): Promise<void> {
  const catalogue = app.get(CatalogueService, { strict: false })
  const pricing = app.get(PricingService, { strict: false })
  const stock = app.get(StockService, { strict: false })
  const variants = product.colours.flatMap((colour) => colour.variants)
  const now = new Date()

  await app.get(Database, { strict: false }).client.transaction(async (tx) => {
    await catalogue.addSizes(SIZES, tx)
    const { id, variantIds } = await catalogue.addProduct(product.texts, product.colours, tx)
    const prices = variants.flatMap(({ prices }, at) =>
      Object.entries(prices).map(([currency, amount]) => ({ variantId: variantIds[at]!, amount, currency })),
    )
    await pricing.setPrices(prices, now, tx)
    if (pieces > 0) await stock.receive(variantIds, pieces, tx)
    await catalogue.show({ id }, now, tx)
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

// In the smallest coin of each currency: a dinar has 1,000 of them, a euro and a pound have 100.
const crewNeck = { TND: 177_000, EUR: 5900, GBP: 4900 }
const largeCrewNeck = { TND: 192_000, EUR: 6400, GBP: 5400 }
const kaftan = { TND: 267_000, EUR: 8900, GBP: 7900 }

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
        { size: 'S', code: 'MERINO-NAVY-S', prices: crewNeck },
        { size: 'M', code: 'MERINO-NAVY-M', prices: crewNeck },
        { size: 'L', code: 'MERINO-NAVY-L', prices: largeCrewNeck },
      ],
    },
    {
      texts: { en: { name: 'Sand' }, fr: { name: 'Sable' }, ar: { name: 'رملي' } },
      variants: [
        { size: 'S', code: 'MERINO-SAND-S', prices: crewNeck },
        { size: 'M', code: 'MERINO-SAND-M', prices: crewNeck },
        { size: 'L', code: 'MERINO-SAND-L', prices: largeCrewNeck },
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
        { size: 'S', code: 'KAFTAN-WHITE-S', prices: kaftan },
        { size: 'M', code: 'KAFTAN-WHITE-M', prices: kaftan },
      ],
    },
  ],
}
