import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { LANGUAGES, MAIN_LANGUAGE, type Language } from '../../languages.js'
import { Refusal, type FieldCode, type WrongField } from '../../problem-details.js'
import type { Money } from '../pricing/money.js'
import { PricingService } from '../pricing/pricing.service.js'
import { addressFrom } from './address.js'
import type {
  AdminProduct,
  AdminProductList,
  ColourText,
  PricedColour,
  ProductText,
  ShopColour,
  ShopProduct,
  ShopProductList,
  SizeList,
} from './answers.js'
import { CatalogueRepository, type StoredProduct, type WholeProduct } from './catalogue.repository.js'
import { variantCode } from './variant-code.js'

type Texts<Fields extends string> = Partial<Record<Language, Partial<Record<Fields, string>>>>
export type ProductTexts = Texts<'name' | 'description'>
export type ColourTexts = Texts<'name'>

export interface NewColour {
  texts: ColourTexts
  /** `size` is the name of a size in the shared list. */
  variants: { size: string; code: string }[]
}

/** All that a save of a product carries. The colours come in the order of the shop. What has no id is new. */
interface SentProduct {
  version: number
  texts: ProductText[]
  colours: { id?: string; texts: ColourText[]; variants: SentVariant[] }[]
}
interface SentVariant {
  id?: string
  sizeId: string
  code: string
  price: Money
}

type WholeColour = WholeProduct['colours'][number]
type Prices = Map<string, Money>

@Injectable()
export class CatalogueService {
  constructor(
    private readonly database: Database,
    private readonly catalogue: CatalogueRepository,
    private readonly pricing: PricingService,
  ) {}

  // ---- What the shop and the admin are shown ----

  /** The products with a colour that the shop shows at `moment`, in one language. */
  async shopList(language: Language, page: number, size: number, moment: Date): Promise<ShopProductList> {
    const prices = await this.pricing.pricesAt(moment)
    const shown = (await this.catalogue.outline()).filter(({ colours }) =>
      colours.some((colour) => isInShop(colour, prices)),
    )
    const ids = shown.slice((page - 1) * size, page * size).map(({ id }) => id)
    const text = new TextsIn(language)
    const products = (ids.length === 0 ? [] : await this.catalogue.products(ids)).map((product, at) => ({
      name: text.required(product.texts, 'name', `/products/${at}/name`),
      colours: coloursInShop(product, prices).map((colour, place) => ({
        address: colour.address,
        name: text.required(colour.texts, 'name', `/products/${at}/colours/${place}/name`),
        ...priceOf(colour, prices),
      })),
    }))
    return { page, size, total: shown.length, products, mainLanguage: MAIN_LANGUAGE, inMainLanguage: text.missing }
  }

  /** The product with the colour at `address`, in one language. Null: the shop shows no such colour at `moment`. */
  async shopProduct(address: string, language: Language, moment: Date): Promise<ShopProduct | null> {
    const product = await this.catalogue.productAt(address)
    if (!product) return null
    const prices = await this.pricing.pricesAt(moment, variantIds([product]))
    const colours = coloursInShop(product, prices)
    const asked = colours.find((colour) => colour.address === address)
    if (!asked) return null

    const text = new TextsIn(language)
    return {
      name: text.required(product.texts, 'name', '/name'),
      description: text.optional(product.texts, 'description', '/description'),
      colour: {
        address,
        name: text.required(asked.texts, 'name', '/colour/name'),
        ...priceOf(asked, prices),
        variants: pricedVariants(asked, prices),
      },
      otherColours: colours
        .filter((colour) => colour !== asked)
        .map((colour, at) => ({
          address: colour.address,
          name: text.required(colour.texts, 'name', `/otherColours/${at}/name`),
        })),
      mainLanguage: MAIN_LANGUAGE,
      inMainLanguage: text.missing,
    }
  }

  /** Every product, also without a price, with its texts in all languages. */
  async adminList(page: number, size: number, moment: Date): Promise<AdminProductList> {
    const all = await this.catalogue.outline()
    const ids = all.slice((page - 1) * size, page * size).map(({ id }) => id)
    const whole = ids.length === 0 ? [] : await this.catalogue.products(ids)
    const prices = await this.pricing.pricesAt(moment, variantIds(whole))
    const products = whole.map((product) => ({
      id: product.id,
      texts: inAllLanguages(product.texts),
      colours: product.colours.map((colour) => ({
        address: colour.address,
        texts: namesInAllLanguages(colour.texts),
        variants: colour.variants.map(({ id, code, size }) => ({
          id,
          size: sizeName(size),
          code,
          price: prices.get(id) ?? null,
        })),
      })),
    }))
    return { page, size, total: all.length, products, mainLanguage: MAIN_LANGUAGE }
  }

  /** One product with what its page in the admin shows and saves. Null: none has this id. */
  async adminProduct(id: string, moment: Date, tx?: Transaction): Promise<AdminProduct | null> {
    const product = await this.catalogue.product(id, tx)
    if (!product) return null
    const prices = await this.pricing.pricesAt(moment, variantIds([product]), tx)
    return {
      id,
      version: product.version,
      texts: inAllLanguages(product.texts),
      colours: product.colours.map(({ id, texts, variants }) => ({
        id,
        texts: namesInAllLanguages(texts),
        variants: variants.map(({ id, sizeId, code }) => ({ id, sizeId, code, price: prices.get(id) ?? null })),
      })),
      currency: this.pricing.currency,
      mainLanguage: MAIN_LANGUAGE,
    }
  }

  /** The sizes that all products share, from the smallest to the largest. */
  async sizeList(): Promise<SizeList> {
    return { sizes: await this.catalogue.sizes() }
  }

  // ---- What is written ----

  /** A product begins with its texts alone. It has no colour yet, so the shop does not show it. */
  async newProduct(texts: ProductText[], now: Date): Promise<AdminProduct> {
    return await this.database.save('/texts', async (tx) => {
      const id = await this.catalogue.addProduct(texts, tx)
      return (await this.adminProduct(id, now, tx))!
    })
  }

  /**
   * Keeps a product as it was sent, if nobody has saved it since that version was opened. A new price holds from `now` on.
   * Null: none has this id.
   */
  async saveProduct(id: string, sent: SentProduct, now: Date): Promise<AdminProduct | null> {
    return await this.database.save('/version', async (tx) => {
      // This comes first. From here on another save of this product waits, so what is read of it stays true.
      const raised = await this.catalogue.raiseVersion(id, sent.version, tx)
      const stored = await this.catalogue.product(id, tx)
      if (!stored) return null
      if (!raised) throw new Refusal([{ field: '/version', code: 'changed' }])
      if (!namesEachOnce(sent.colours, stored.colours)) throw new Refusal([{ field: '/colours', code: 'changed' }])
      const wrong = await this.wrongVariants(sent, stored, tx)
      if (wrong.length > 0) throw new Refusal(wrong)

      await this.catalogue.writeProductTexts(id, sent.texts, tx)
      const colourIds = await this.catalogue.writeColours(id, sent.colours, tx)
      const variants = sent.colours.flatMap((colour, at) =>
        colour.variants.map((variant) => ({ ...variant, colourId: colourIds[at]! })),
      )
      const ids = await this.catalogue.writeVariants(variants, tx)
      const prices = variants.map(({ price }, at) => ({ variantId: ids[at]!, ...price }))
      await this.pricing.changePrices(prices, now, tx)
      return await this.adminProduct(id, now, tx)
    })
  }

  /**
   * Everything that is wrong with the variants of a save. Each colour names those that it has once, and each of them with
   * its size. One size stands once in a colour, and one code once in the shop. A price in another currency than the shop
   * has now was typed before that changed: its number means something else today.
   */
  private async wrongVariants(sent: SentProduct, stored: StoredProduct, tx: Transaction): Promise<WrongField[]> {
    const sizes = new Set((await this.catalogue.sizes(tx)).map(({ id }) => id))
    const own = new Set(variantIds([stored]))
    const codes = sent.colours.flatMap(({ variants }) => variants.map(({ code }) => code))
    const others = (await this.catalogue.variantsWith(codes, tx)).filter(({ id }) => !own.has(id))
    // Two that are the same in this save are both named: they can stand in two colours, far from each other on the page.
    const doubles = codes.filter((code, at) => codes.indexOf(code) !== at)
    const takenCodes = new Set([...others.map(({ code }) => code), ...doubles])

    const wrong: WrongField[] = []
    for (const [at, { id, variants }] of sent.colours.entries()) {
      const kept = stored.colours.find((colour) => colour.id === id)?.variants ?? []
      const keepTheirSize = kept.every(({ id, sizeId }) =>
        variants.some((variant) => variant.id === id && variant.sizeId === sizeId),
      )
      if (!namesEachOnce(variants, kept) || !keepTheirSize) {
        wrong.push({ field: `/colours/${at}/variants`, code: 'changed' })
      }

      const takenSizes = new Set<string>()
      for (const [nth, { sizeId, code, price }] of variants.entries()) {
        const say = (part: string, code: FieldCode) =>
          wrong.push({ field: `/colours/${at}/variants/${nth}/${part}`, code })
        if (!sizes.has(sizeId)) say('sizeId', 'unknown')
        if (takenSizes.has(sizeId)) say('sizeId', 'taken')
        if (takenCodes.has(code)) say('code', 'taken')
        if (price.currency !== this.pricing.currency) say('price/currency', 'changed')
        takenSizes.add(sizeId)
      }
    }
    return wrong
  }

  /**
   * Keeps the names and the order of the sizes as they were sent, if nobody has changed one since the list was opened. One
   * without an id is new. None is deleted: the list is always sent whole, so one that is missing in it was added by somebody
   * else meanwhile. The versions belong to the sizes, not to the list, so what was read of it must still be so at the end.
   */
  async saveSizes(sent: { id?: string; version?: number; name: string }[]): Promise<SizeList> {
    return await this.database.save(
      '/sizes',
      async (tx) => {
        const stored = await this.catalogue.sizes(tx)
        const missing = stored.filter(({ id }) => !sent.some((size) => size.id === id))

        const wrong: WrongField[] = []
        const taken = new Set(missing.map(({ name }) => withoutCapitals(name)))
        for (const [at, { name }] of sent.entries()) {
          if (taken.has(withoutCapitals(name))) wrong.push({ field: `/sizes/${at}/name`, code: 'taken' })
          taken.add(withoutCapitals(name))
        }
        const isAsOpened = stored.every(({ id, version }) =>
          sent.some((size) => size.id === id && size.version === version),
        )
        if (!namesEachOnce(sent, stored) || !isAsOpened) wrong.push({ field: '/sizes', code: 'changed' })
        if (wrong.length > 0) throw new Refusal(wrong)

        await this.catalogue.writeSizes(sent, tx)
        return { sizes: await this.catalogue.sizes(tx) }
      },
      'Serializable',
    )
  }

  /** Puts the sizes into the shared list that are not there yet. `place` sorts them from small to large. */
  async addSizes(sizes: { name: string; place: number }[], tx: Transaction): Promise<void> {
    const known = new Set((await this.catalogue.sizes(tx)).map(({ name }) => withoutCapitals(name)))
    const added = sizes.filter(({ name }) => !known.has(withoutCapitals(name)))
    if (added.length > 0) await this.catalogue.addSizes(added, tx)
  }

  /** Writes a product with its colours and variants, without prices. Gives back the ids of the variants, in this order. */
  async addProduct(texts: ProductTexts, colours: NewColour[], tx: Transaction): Promise<string[]> {
    const name = nameIn(texts, 'a product')
    const sizes = new Map((await this.catalogue.sizes(tx)).map(({ id, name }) => [withoutCapitals(name), id]))
    const productId = await this.catalogue.addProduct(
      rowsOf(texts).map(([language, text]) => ({
        language,
        name: written(text.name),
        description: written(text.description),
      })),
      tx,
    )
    const ids: string[] = []
    for (const [at, colour] of colours.entries()) {
      const address = await this.freeAddress(addressFrom(name, nameIn(colour.texts, 'a colour')), tx)
      const colourTexts = rowsOf(colour.texts).map(([language, text]) => ({ language, name: written(text.name) }))
      const colourId = await this.catalogue.addColour({ productId, address, place: at + 1 }, colourTexts, tx)
      const variants = colour.variants.map(({ size, code }) => {
        const sizeId = sizes.get(withoutCapitals(size))
        if (!sizeId) throw new Error(`no size "${size}" in the list of sizes`)
        const kept = variantCode.safeParse(code)
        if (!kept.success) throw new Error(`"${code}" is no code for a variant`)
        return { colourId, sizeId, code: kept.data }
      })
      ids.push(...(await this.catalogue.writeVariants(variants, tx)))
    }
    return ids
  }

  /** The address itself, or with "-2", "-3" at its end when it is taken. */
  private async freeAddress(address: string, tx: Transaction): Promise<string> {
    if (address === '') throw new Error('a name needs a letter or a digit: the address is made from it')
    let free = address
    for (let number = 2; await this.catalogue.isTaken(free, tx); number += 1) free = `${address}-${number}`
    return free
  }
}

/**
 * A save carries the whole list (decision 0029): it names each row that is stored once, and no other. What has no id is
 * new. False: one is missing, there twice, or not known here. None of these is ever taken for "delete it".
 */
function namesEachOnce(sent: { id?: string }[], stored: { id: string }[]): boolean {
  const ids = sent.flatMap(({ id }) => id ?? [])
  return ids.length === stored.length && stored.every(({ id }) => ids.includes(id))
}

// ---- Texts ----

type TextRow<Field extends string> = { language: string } & Record<Field, string | null>

/** A text that is empty is missing, exactly like one that has no row. */
const textIn = <Field extends string>(rows: TextRow<Field>[], language: Language, field: Field): string | null =>
  rows.find((row) => row.language === language)?.[field] || null

const inAllLanguages = (rows: TextRow<'name' | 'description'>[]): ProductText[] =>
  LANGUAGES.map((language) => ({
    language,
    name: textIn(rows, language, 'name'),
    description: textIn(rows, language, 'description'),
  }))

const namesInAllLanguages = (rows: TextRow<'name'>[]): ColourText[] =>
  LANGUAGES.map((language) => ({ language, name: textIn(rows, language, 'name') }))

/** Reads texts in one language, takes a missing one from the main language and remembers where that happened. */
class TextsIn {
  readonly missing: string[] = []

  constructor(private readonly language: Language) {}

  optional<Field extends string>(rows: TextRow<Field>[], field: Field, path: string): string | null {
    const asked = textIn(rows, this.language, field)
    if (asked !== null) return asked
    const main = textIn(rows, MAIN_LANGUAGE, field)
    if (main !== null) this.missing.push(path)
    return main
  }

  required<Field extends string>(rows: TextRow<Field>[], field: Field, path: string): string {
    const text = this.optional(rows, field, path)
    if (text === null) throw new Error(`${path}: the text in the main language is missing`)
    return text
  }
}

/** A text of nothing but spaces is missing too. */
const written = (text: string | null | undefined) => text?.trim() || null

const rowsOf = <Text>(texts: Partial<Record<Language, Text>>) =>
  LANGUAGES.flatMap((language) => {
    const text = texts[language]
    return text ? [[language, text] as const] : []
  })

function nameIn(texts: ColourTexts, what: string): string {
  const name = texts[MAIN_LANGUAGE]?.name?.trim()
  if (!name) throw new Error(`${what} needs a name in the main language, ${MAIN_LANGUAGE}`)
  return name
}

// ---- Sizes and prices ----

/** Two names of sizes that differ only in capitals are one name. */
const withoutCapitals = (name: string) => name.toLowerCase()

/** Prisma's types allow for no size. The table does not: each variant must have one. */
const sizeName = (size: WholeColour['variants'][number]['size']) => size!.name

const variantIds = (products: { colours: { variants: { id: string }[] }[] }[]) =>
  products.flatMap(({ colours }) => colours.flatMap(({ variants }) => variants.map(({ id }) => id)))

const pricedVariants = (colour: WholeColour, prices: Prices): ShopColour['variants'] =>
  colour.variants.flatMap(({ id, code, size }) => {
    const price = prices.get(id)
    return price ? [{ size: sizeName(size), code, price }] : []
  })

/** The shop shows a colour that has an address, and a price for at least one of its variants. */
const isInShop = <Colour extends { address: string | null; variants: { id: string }[] }>(
  colour: Colour,
  prices: Prices,
): colour is Colour & { address: string } => colour.address !== null && colour.variants.some(({ id }) => prices.has(id))

const coloursInShop = (product: WholeProduct, prices: Prices) =>
  product.colours.filter((colour) => isInShop(colour, prices))

function priceOf(colour: WholeColour, prices: Prices): Pick<PricedColour, 'lowestPrice' | 'samePrice'> {
  const all = pricedVariants(colour, prices).map(({ price }) => price)
  const lowestPrice = all.reduce((lowest, price) => (price.amount < lowest.amount ? price : lowest))
  return { lowestPrice, samePrice: all.every(({ amount }) => amount === lowestPrice.amount) }
}
