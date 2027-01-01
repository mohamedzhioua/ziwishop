import type { INestApplicationContext } from '@nestjs/common'
import sharp from 'sharp'
import type { Currency } from './currencies.js'
import { Database } from './database/database.js'
import { inFirstShop } from './first-shop.js'
import { CatalogueService, type ColourTexts, type ProductTexts } from './modules/catalogue/catalogue.service.js'
import { PicturesService } from './modules/catalogue/pictures.service.js'
import { PricingService } from './modules/pricing/pricing.service.js'
import { Refusal } from './problem-details.js'
import { StockService } from './modules/stock/stock.service.js'

export interface NewProduct {
  texts: ProductTexts
  colours: NewColour[]
}
interface NewColour {
  texts: ColourTexts
  /** The colour of its picture. */
  shade?: string
  variants: { size: string; code: string; prices: Record<Currency, number> }[]
}

const SIZES = ['XS', 'S', 'M', 'L', 'XL'].map((name, at) => ({ name, place: at + 1 }))

/** Stands in for a photograph: one plain colour, as narrow as the API takes it. */
const plainPicture = (shade = '#8d8578') =>
  sharp({ create: { width: 800, height: 1000, channels: 3, background: shade } })
    .png()
    .toBuffer()

/**
 * Writes a product through the modules that own its rows, with so many pieces of each variant and a plain picture of each
 * colour, and shows it. The product is kept whole or not at all. A picture has files beside its row, so it comes after that:
 * when one fails, the product stays in the admin, not shown yet. A test that counts pieces begins with none.
 */
export async function fillIn(app: INestApplicationContext, product: NewProduct, pieces = 0): Promise<void> {
  await inFirstShop(app.get(Database, { strict: false }), () => fillInHere(app, product, pieces))
}

async function fillInHere(app: INestApplicationContext, product: NewProduct, pieces: number): Promise<void> {
  const catalogue = app.get(CatalogueService, { strict: false })
  const pictures = app.get(PicturesService, { strict: false })
  const pricing = app.get(PricingService, { strict: false })
  const stock = app.get(StockService, { strict: false })
  const variants = product.colours.flatMap((colour) => colour.variants)
  const now = new Date()

  const { client } = app.get(Database, { strict: false })
  const added = await client.transaction(async (tx) => {
    await catalogue.addSizes(SIZES, tx)
    const { id, variantIds } = await catalogue.addProduct(product.texts, product.colours, tx)
    const prices = variants.flatMap(({ prices }, at) =>
      Object.entries(prices).map(([currency, amount]) => ({ variantId: variantIds[at]!, amount, currency })),
    )
    await pricing.setPrices(prices, now, tx)
    if (pieces > 0) await stock.receive(variantIds, pieces, tx)
    const written = (await catalogue.adminProduct(id, now, tx))!
    // "Show" would refuse it for something else than a picture. Then nothing of it is kept.
    if (written.colours.every(({ missing }) => missing.some((need) => need !== 'picture'))) {
      throw new Refusal([{ field: '/colours', code: 'missing' }])
    }
    return written
  })

  for (const [at, { id }] of added.colours.entries()) {
    await pictures.add(id, await plainPicture(product.colours[at]!.shade))
  }
  await client.transaction((tx) => catalogue.show({ id: added.id }, now, tx))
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
      shade: '#232d47',
      variants: [
        { size: 'S', code: 'MERINO-NAVY-S', prices: crewNeck },
        { size: 'M', code: 'MERINO-NAVY-M', prices: crewNeck },
        { size: 'L', code: 'MERINO-NAVY-L', prices: largeCrewNeck },
      ],
    },
    {
      texts: { en: { name: 'Sand' }, fr: { name: 'Sable' }, ar: { name: 'رملي' } },
      shade: '#cbb591',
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
      shade: '#e6e3dc',
      variants: [
        { size: 'S', code: 'KAFTAN-WHITE-S', prices: kaftan },
        { size: 'M', code: 'KAFTAN-WHITE-M', prices: kaftan },
      ],
    },
  ],
}
