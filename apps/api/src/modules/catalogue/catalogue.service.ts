import { isDeepStrictEqual } from 'node:util'
import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import { CURRENCIES } from '../../currencies.js'
import { Database, type Transaction } from '../../database/database.js'
import { LANGUAGES, MAIN_LANGUAGE, type Language } from '../../languages.js'
import { Refusal, type FieldCode, type WrongField } from '../../problem-details.js'
import { blocksOf, deliveryToShow } from '../pricing/country-rule.js'
import { CountryRulesService } from '../pricing/country-rules.service.js'
import type { Money } from '../pricing/money.js'
import { PricingService } from '../pricing/pricing.service.js'
import { StockService } from '../stock/stock.service.js'
import { addressFrom, freeAddress } from './address.js'
import type {
  AdminProduct,
  AdminProductList,
  ColourNeed,
  ColourText,
  CountryList,
  PricedColour,
  ProductLabel,
  ProductState,
  ProductText,
  ShopProduct,
  ShopProductList,
  SizeList,
  SoldColour,
  VariantPrice,
} from './answers.js'
import { CatalogueRepository, type Only, type StoredProduct, type WholeProduct } from './catalogue.repository.js'
import { CategoriesRepository } from './categories.repository.js'
import { CollectionsRepository } from './collections.repository.js'
import { picturesInAllLanguages, wrongPictures, type SentPicture } from './colour-pictures.js'
import { pagesWith } from './country-pages.js'
import { adminFacts, modelOf, shopFacts, wrongFacts, type Model, type SentFacts } from './facts.js'
import { FactsRepository, type StoredFacts } from './facts.repository.js'
import { PicturesRepository } from './pictures.repository.js'
import { picturesIn, type ShopPicture, type StoredPicture } from './shop-picture.js'
import { sizeGuideInShop } from './size-guide-in-shop.js'
import { SizeGuidesRepository } from './size-guides.repository.js'
import { withoutCapitals, wrongTexts, type SentSize } from './size-names.js'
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
export interface SentProduct {
  version: number
  texts: ProductText[]
  colours: { id?: string; texts: ColourText[]; variants: SentVariant[]; pictures?: SentPicture[]; model?: Model }[]
  categories?: string[]
  collections?: string[]
  facts?: SentFacts
  sizeGuideId?: string | null
}
interface SentVariant {
  id?: string
  sizeId: string
  code: string
  /** One for each currency, in any order. */
  prices: Money[]
  forSale: boolean
}

/** What a variant is called. */
export interface VariantNames {
  name: string
  colour: string
  size: string
}
/** A variant that somebody chose. Without an address the shop does not show its colour, without a price it does not sell it. */
export interface ChosenVariant extends VariantNames {
  code: string
  address: string | null
  picture: ShopPicture | null
  price: Money | null
}

type WholeColour = WholeProduct['colours'][number]
type Prices = Map<string, Money>

@Injectable()
export class CatalogueService {
  constructor(
    private readonly database: Database,
    private readonly catalogue: CatalogueRepository,
    private readonly categories: CategoriesRepository,
    private readonly collections: CollectionsRepository,
    private readonly pictures: PicturesRepository,
    private readonly pricing: PricingService,
    private readonly rules: CountryRulesService,
    private readonly stock: StockService,
    private readonly facts: FactsRepository,
    private readonly sizeGuides: SizeGuidesRepository,
  ) {}

  // ---- What the shop and the admin are shown ----

  /**
   * One page of the products with a colour that the shop of a country shows at `moment`, in one language. Or of `only` some.
   */
  async shopList(
    country: Country,
    language: Language,
    page: number,
    size: number,
    moment: Date,
    only: Only = {},
  ): Promise<ShopProductList> {
    const { currency } = COUNTRIES[country]
    const priced = this.pricing.variantsWithPrice(currency, moment)
    const cut = await this.catalogue.shopPage(priced, page, size, only)
    const prices = await this.pricing.pricesAt(currency, moment, variantIds(cut.products))
    const shown = cut.products
      .map((product) => ({ ...product, colours: coloursInShop(product, prices) }))
      // Somebody may have hidden a product since the page was cut.
      .filter(({ colours }) => colours.length > 0)
    const { canBeBought } = await this.stock.forShop(variantIds(shown))
    const { [language]: sizeNames } = await this.catalogue.sizeNamesIn([language])
    const text = new TextsIn(language)
    const products = shown.map((product, at) => {
      const path = `/products/${at}`
      const name = text.required(product.texts, 'name', `${path}/name`)
      const colours = product.colours.map((colour, place) => ({
        address: colour.address,
        name: text.required(colour.texts, 'name', `${path}/colours/${place}/name`),
        ...priceOf(colour, prices, canBeBought),
      }))
      const names = { [`${path}/name`]: name, [`${path}/colours/0/name`]: colours[0]!.name }
      const [picture] = text.pictures(product.colours[0]!.pictures.slice(0, 1), names, () => `${path}/picture/text`)
      const { lowestPrice } = colours[0]!
      const sizes = soldVariants(product.colours[0]!, prices).map(({ id, sizeId, code, size }) => {
        const price = prices.get(id)!
        return {
          size: sizeNames.get(sizeId) ?? sizeName(size),
          code,
          price: price.amount === lowestPrice.amount ? null : price,
          soldOut: !canBeBought.has(id),
        }
      })
      return { name, label: labelOf(product, prices, canBeBought, moment), picture: picture!, colours, sizes }
    })
    return { page, size, total: cut.total, products, mainLanguage: MAIN_LANGUAGE, inMainLanguage: text.missing }
  }

  /** The same of what is new at `moment`. */
  async newList(
    country: Country,
    language: Language,
    page: number,
    size: number,
    moment: Date,
  ): Promise<ShopProductList> {
    return await this.shopList(country, language, page, size, moment, { firstShownAfter: newSince(moment) })
  }

  /** How many products are new in a country at `moment`. */
  async newTotal(country: Country, moment: Date): Promise<number> {
    const priced = this.pricing.variantsWithPrice(COUNTRIES[country].currency, moment)
    return await this.catalogue.shopTotal(priced, { firstShownAfter: newSince(moment) })
  }

  /** How many pages the list of what is new has at `moment`, in each country where something is. */
  async newPages(moment: Date): Promise<CountryList[]> {
    const totals = await Promise.all(
      (Object.keys(COUNTRIES) as Country[]).map((country) => this.newTotal(country, moment)),
    )
    return pagesWith(totals)
  }

  /** Every address of a colour in the shop at `moment`, each once, with the countries that sell it. */
  async shopAddresses(moment: Date): Promise<SoldColour[]> {
    const countries = Object.keys(COUNTRIES) as Country[]
    const sold = await Promise.all(
      countries.map((country) =>
        this.catalogue.shopAddresses(this.pricing.variantsWithPrice(COUNTRIES[country].currency, moment)),
      ),
    )
    const soldIn = new Map<string, Country[]>()
    for (const [at, addresses] of sold.entries()) {
      for (const address of addresses) soldIn.set(address, [...(soldIn.get(address) ?? []), countries[at]!])
    }
    return [...soldIn].map(([address, countries]) => ({ address, countries }))
  }

  /** The product with the colour at `address`, in one language. Null: the country's shop shows no such colour at `moment`. */
  async shopProduct(address: string, country: Country, language: Language, moment: Date): Promise<ShopProduct | null> {
    const product = await this.catalogue.productAt(address)
    if (!product) return null
    const prices = await this.pricing.pricesAt(COUNTRIES[country].currency, moment, variantIds([product]))
    const colours = coloursInShop(product, prices)
    const asked = colours.find((colour) => colour.address === address)
    if (!asked) return null
    const facts = await this.facts.of(product.id)
    const model = facts.models.get(asked.id)
    const guide = product.sizeGuideId === null ? null : await this.sizeGuides.one(product.sizeGuideId)
    const sold = soldVariants(asked, prices)
    const { [language]: sizeNames } = await this.catalogue.sizeNamesIn([language])
    const { canBeBought, fewLeft } = await this.stock.forShop(sold.map(({ id }) => id))
    const rule = await this.rules.ruleOf(country)

    const text = new TextsIn(language)
    const name = text.required(product.texts, 'name', '/name')
    const colourName = text.required(asked.texts, 'name', '/colour/name')
    const names = { '/name': name, '/colour/name': colourName }
    const pictures = text.pictures(asked.pictures, names, (at) => `/colour/pictures/${at}/text`)
    return {
      id: product.id,
      name,
      description: text.optional(product.texts, 'description', '/description'),
      colour: {
        address,
        name: colourName,
        pictures,
        ...priceOf(asked, prices, canBeBought),
        variants: sold.map(({ id, sizeId, code, size }) => ({
          size: sizeNames.get(sizeId) ?? sizeName(size),
          code,
          price: prices.get(id)!,
          soldOut: !canBeBought.has(id),
          fewLeft: fewLeft.has(id),
        })),
        model: model ? { height: model.height, size: sizeNames.get(model.sizeId) ?? model.size } : null,
      },
      facts: shopFacts(facts, text.optional(product.texts, 'care', '/facts/care'), language),
      otherColours: colours
        .filter((colour) => colour !== asked)
        .map((colour, at) => ({
          address: colour.address,
          name: text.required(colour.texts, 'name', `/otherColours/${at}/name`),
        })),
      sizeGuide: guide && sizeGuideInShop(guide, sizesOf(colours, prices, sizeNames), text),
      delivery: rule && deliveryToShow(rule),
      returnRule: rule && { days: rule.returnDays, fee: rule.returnFee },
      noCheckout: blocksOf(country, rule),
      mainLanguage: MAIN_LANGUAGE,
      inMainLanguage: text.missing,
    }
  }

  /** The id of the variant with this code, whether it is sold or not. Null: none has it. */
  async variantWith(code: string): Promise<string | null> {
    return await this.catalogue.idOfVariant(code)
  }

  /**
   * These variants, in this order, with what a buyer who chose them is shown at `moment`. One without a price is not sold
   * in this country, or no longer. `forStaff` has what each is called in the main language, as staff read it. `inMainLanguage`
   * begins with the place of the variant: `/0/name`. A caller with a transaction hands it on, so that nobody waits for a
   * second connection with one in hand.
   */
  async variantsFor(
    ids: string[],
    country: Country,
    language: Language,
    moment: Date,
    tx?: Transaction,
  ): Promise<{ variants: ChosenVariant[]; forStaff: VariantNames[]; inMainLanguage: string[] }> {
    const products = await this.catalogue.productsOf(ids, tx)
    const prices = await this.pricing.pricesAt(COUNTRIES[country].currency, moment, variantIds(products), tx)
    const sizeNames = await this.catalogue.sizeNamesIn([language, MAIN_LANGUAGE], tx)
    const found = new Map(
      products.flatMap((product) =>
        product.colours.flatMap((colour) =>
          colour.variants.map((variant) => [variant.id, { product, colour, variant }] as const),
        ),
      ),
    )
    const [text, main] = [new TextsIn(language), new TextsIn(MAIN_LANGUAGE)]
    const forStaff = ids.map((id, at) => {
      const { product, colour, variant } = found.get(id)!
      return {
        name: main.required(product.texts, 'name', `/${at}/name`),
        colour: main.required(colour.texts, 'name', `/${at}/colour`),
        size: sizeNames[MAIN_LANGUAGE].get(variant.sizeId) ?? sizeName(variant.size),
      }
    })
    const variants = ids.map((id, at) => {
      const { product, colour, variant } = found.get(id)!
      const name = text.required(product.texts, 'name', `/${at}/name`)
      const colourName = text.required(colour.texts, 'name', `/${at}/colour`)
      const names = { [`/${at}/name`]: name, [`/${at}/colour`]: colourName }
      const [picture = null] = text.pictures(colour.pictures.slice(0, 1), names, () => `/${at}/picture/text`)
      const address = isInShop(product, colour, prices) ? colour.address : null
      const isSold = address !== null && soldVariants(colour, prices).includes(variant)
      return {
        code: variant.code,
        name,
        colour: colourName,
        size: sizeNames[language].get(variant.sizeId) ?? sizeName(variant.size),
        address,
        picture,
        price: isSold ? prices.get(id)! : null,
      }
    })
    return { variants, forStaff, inMainLanguage: text.missing }
  }

  /** What staff call this variant: with its names in the main language, as `forStaff` above. Null: none has this id. */
  async variantForStaff(id: string): Promise<(VariantNames & { code: string }) | null> {
    const [variant] = await this.catalogue.variants([id])
    if (!variant) return null
    const { [MAIN_LANGUAGE]: sizeNames } = await this.catalogue.sizeNamesIn([MAIN_LANGUAGE])
    const main = new TextsIn(MAIN_LANGUAGE)
    return {
      name: main.required(variant.colour!.product!.texts, 'name', '/name'),
      colour: main.required(variant.colour!.texts, 'name', '/colour'),
      size: sizeNames.get(variant.sizeId) ?? sizeName(variant.size),
      code: variant.code,
    }
  }

  /**
   * For new rows of another module that will point to these variants, in its transaction: until that is over nobody changes
   * their codes. It never waits. While a save or a file holds one of them, the caller's save ends at once with `BeingSaved`.
   */
  async holdVariants(ids: string[], tx: Transaction): Promise<void> {
    await this.catalogue.holdVariants(ids, tx)
  }

  /** Every product, also one that is not in the shop, with its texts in all languages. */
  async adminList(page: number, size: number, moment: Date): Promise<AdminProductList> {
    const cut = await this.catalogue.adminPage(page, size)
    const prices = await this.pricing.pricesInEachCurrency(moment, variantIds(cut.products))
    const products = cut.products.map((product) => ({
      id: product.id,
      state: stateOf(product),
      texts: inAllLanguages(product.texts),
      colours: product.colours.map((colour) => ({
        address: colour.address,
        missing: whatIsMissing(colour, prices),
        texts: namesInAllLanguages(colour.texts),
        variants: colour.variants.map(({ id, code, size, forSale }) => ({
          id,
          size: sizeName(size),
          code,
          prices: inEachCurrency(prices.get(id)),
          forSale,
        })),
      })),
    }))
    return { page, size, total: cut.total, products, mainLanguage: MAIN_LANGUAGE }
  }

  /** One product with what its page in the admin shows and saves. Null: none has this id. */
  async adminProduct(id: string, moment: Date, tx?: Transaction): Promise<AdminProduct | null> {
    return (await this.adminProducts([id], moment, tx))[0] ?? null
  }

  /** The same of each of these products, in no order. One that is not there is left out. */
  async adminProducts(ids: string[], moment: Date, tx?: Transaction): Promise<AdminProduct[]> {
    const products = await this.catalogue.products(ids, tx)
    if (products.length === 0) return []
    const variants = variantIds(products)
    const prices = await this.pricing.pricesInEachCurrency(moment, variants, tx)
    const factsOf = await this.facts.ofEach(ids, tx)
    const lines = new Map((await this.stock.linesOf(variants, tx)).map((line) => [line.variantId, line]))
    return products.map((product) => {
      const facts = factsOf.get(product.id)!
      return {
        id: product.id,
        version: product.version,
        state: stateOf(product),
        texts: inAllLanguages(product.texts),
        colours: product.colours.map((colour) => ({
          id: colour.id,
          missing: whatIsMissing(colour, prices),
          texts: namesInAllLanguages(colour.texts),
          variants: colour.variants.map(({ id, sizeId, code, forSale }) => ({
            id,
            sizeId,
            code,
            prices: inEachCurrency(prices.get(id)),
            forSale,
          })),
          pictures: picturesInAllLanguages(colour.pictures),
          model: modelOf(facts, colour.id),
        })),
        categories: product.categories.map(({ categoryId }) => categoryId),
        collections: product.collections.map(({ collectionId }) => collectionId),
        facts: adminFacts(facts),
        sizeGuideId: product.sizeGuideId,
        stock: variantIds([product]).flatMap((id) => lines.get(id) ?? []),
        currencies: CURRENCIES,
        mainLanguage: MAIN_LANGUAGE,
      }
    })
  }

  /** The sizes that all products share, from the smallest to the largest. */
  async sizeList(tx?: Transaction): Promise<SizeList> {
    const sizes = await this.catalogue.sizes(tx)
    return { sizes: sizes.map(({ texts, ...size }) => ({ ...size, texts: namesInAllLanguages(texts) })) }
  }

  // ---- What is written ----

  /** A product begins with its texts alone. Nobody has shown it yet. */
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
      const isThere = await this.saveProductIn(id, sent, now, tx)
      return isThere ? await this.adminProduct(id, now, tx) : null
    })
  }

  /**
   * The same inside a transaction of the caller, who gives it up when this refuses: the version is raised by then. False:
   * none has this id.
   */
  async saveProductIn(id: string, sent: SentProduct, now: Date, tx: Transaction): Promise<boolean> {
    // This comes first. From here on another save of this product waits, so what is read of it stays true.
    const raised = await this.catalogue.raiseVersion(id, sent.version, tx)
    const stored = await this.catalogue.product(id, tx)
    if (!stored) return false
    if (!raised) throw new Refusal([{ field: '/version', code: 'changed' }])
    if (!namesEachOnce(sent.colours, stored.colours)) throw new Refusal([{ field: '/colours', code: 'changed' }])
    const facts = await this.facts.of(id, tx)
    const sizes = await this.sizesFor(sent, stored, facts, tx)
    const categories = stored.categories.map(({ categoryId }) => categoryId)
    const collections = stored.collections.map(({ collectionId }) => collectionId)
    const wrong = [
      ...(await this.wrongVariants(sent, stored, sizes, tx)),
      ...wrongPictures(sent.colours, stored.colours),
      ...(await wrongGroups('/categories', sent.categories, categories, this.categories, tx)),
      ...(await wrongGroups('/collections', sent.collections, collections, this.collections, tx)),
      ...wrongFacts(sent, facts, sizes),
      ...(await this.wrongSizeGuide(sent, stored, tx)),
    ]
    if (wrong.length > 0) throw new Refusal(wrong)

    // Only the parts that are not stored like this already: a file with a new price for every product has a minute. The care
    // of a language needs its row, so a language without one is written although it has no text.
    if (stored.texts.length < LANGUAGES.length || !isDeepStrictEqual(sent.texts, inAllLanguages(stored.texts))) {
      await this.catalogue.writeProductTexts(id, sent.texts, tx)
    }
    const colourIds = haveTheSameNames(sent.colours, stored.colours)
      ? stored.colours.map(({ id }) => id)
      : await this.catalogue.writeColours(id, sent.colours, tx)
    const variants = sent.colours.flatMap((colour, at) =>
      colour.variants.map((variant) => ({ ...variant, colourId: colourIds[at]! })),
    )
    const ids = haveTheSameVariants(sent.colours, stored.colours)
      ? variants.map(({ id }) => id!)
      : await this.writeVariants(variants, tx)
    const prices = variants.flatMap(({ prices }, at) => prices.map((price) => ({ variantId: ids[at]!, ...price })))
    await this.pricing.changePrices(prices, now, tx)
    for (const { id, pictures = [] } of sent.colours) {
      const kept = picturesInAllLanguages(stored.colours.find((colour) => colour.id === id)?.pictures ?? [])
      const isKept = isDeepStrictEqual(
        pictures,
        kept.map(({ id, texts }) => ({ id, texts })),
      )
      if (!isKept) await this.pictures.write(pictures, tx)
    }
    if (sent.categories && !isDeepStrictEqual(new Set(sent.categories), new Set(categories))) {
      await this.catalogue.writeCategories(id, sent.categories, tx)
    }
    if (sent.collections && !isDeepStrictEqual(new Set(sent.collections), new Set(collections))) {
      await this.catalogue.writeCollections(id, sent.collections, tx)
    }
    const models = sent.colours.map(({ model }, at) => ({ id: colourIds[at]!, model }))
    await this.facts.write(
      id,
      isDeepStrictEqual(sent.facts, adminFacts(facts)) ? undefined : sent.facts,
      models.filter(({ id, model }) => !isDeepStrictEqual(model, modelOf(facts, id))),
      tx,
    )
    if (sent.sizeGuideId !== undefined && sent.sizeGuideId !== stored.sizeGuideId) {
      await this.catalogue.nameSizeGuide(id, sent.sizeGuideId, tx)
    }
    // A new colour of a product in the shop is there at once. Any other one waits for the next "show".
    const haveAddresses = colourIds.every((id) => stored.colours.some((colour) => colour.id === id && colour.address))
    if (stored.isShown && !haveAddresses) await this.giveAddresses((await this.catalogue.product(id, tx))!, tx)
    return true
  }

  /**
   * Staff show a product in the shop, or it is refused with everything that is missing. Shown a second time, nothing changes.
   * It is refused too when somebody else has saved it since `version` was opened: its addresses last, so nobody makes them of
   * names that they have not seen. The version stays, here and in `hideProduct`: whoever has the product open can still save
   * it. Null: none has this id.
   */
  async showProduct(id: string, version: number, now: Date): Promise<AdminProduct | null> {
    return await this.database.save('/version', async (tx) => {
      await this.show({ id, version }, now, tx)
      return await this.adminProduct(id, now, tx)
    })
  }

  /** Staff hide a product. One that nobody has shown stays "not shown yet". Null: none has this id. */
  async hideProduct(id: string, now: Date): Promise<AdminProduct | null> {
    return await this.database.save('/version', async (tx) => {
      await this.catalogue.mark(id, { isShown: false }, tx)
      return await this.adminProduct(id, now, tx)
    })
  }

  /** What "show" does, inside a transaction of the caller. Who has just written the product names no version. */
  async show({ id, version }: { id: string; version?: number }, now: Date, tx: Transaction): Promise<void> {
    // This comes first. From here on whoever else shows, hides or saves this product waits, so what is read of it stays true.
    await this.catalogue.mark(id, { isShown: true }, tx)
    const product = await this.catalogue.product(id, tx)
    if (!product) return
    if (version !== undefined && version !== product.version) {
      throw new Refusal([{ field: '/version', code: 'changed' }])
    }

    const missing: WrongField[] = []
    const say = (field: string) => missing.push({ field, code: 'missing' })
    const nameField = `/texts/${LANGUAGES.indexOf(MAIN_LANGUAGE)}/name`
    if (mainName(product) === null) say(nameField)
    for (const [at, colour] of product.colours.entries()) {
      if (mainName(colour) === null) say(`/colours/${at}${nameField}`)
    }
    // A price in one currency is enough: then the shop can show it where that one is paid.
    const prices = await this.pricing.pricesInEachCurrency(now, variantIds([product]), tx)
    if (product.colours.every((colour) => whatIsMissing(colour, prices).length > 0)) say('/colours')
    if (missing.length > 0) throw new Refusal(missing)

    await this.giveAddresses(product, tx)
    if (!product.firstShownAt) await this.catalogue.mark(id, { firstShownAt: now }, tx)
  }

  /** Each colour that has no address gets one, from the names of this moment. It never changes afterwards (decision 0023). */
  private async giveAddresses(product: StoredProduct, tx: Transaction): Promise<void> {
    const given: { id: string; address: string }[] = []
    for (const colour of product.colours.filter(({ address }) => address === null)) {
      // Taken by another colour of the shop, or by one of this product a moment ago.
      const isTaken = async (address: string) =>
        given.some((other) => other.address === address) || (await this.catalogue.isTaken(address, tx))
      const address = await freeAddress(addressFrom(mainName(product)!, mainName(colour)!), isTaken)
      given.push({ id: colour.id, address })
    }
    await this.catalogue.writeAddresses(given, tx)
  }

  /** The sizes that a save may name. The whole list is only asked for when the product does not have each of them already. */
  private async sizesFor(
    { colours }: SentProduct,
    stored: StoredProduct,
    { models }: StoredFacts,
    tx: Transaction,
  ): Promise<Set<string>> {
    const own = new Set([
      ...stored.colours.flatMap(({ variants }) => variants.map(({ sizeId }) => sizeId)),
      ...[...models.values()].map(({ sizeId }) => sizeId),
    ])
    const sent = colours.flatMap(({ variants, model }) => [...variants, ...(model ? [model] : [])])
    if (sent.every(({ sizeId }) => own.has(sizeId))) return own
    return new Set((await this.catalogue.sizes(tx)).map(({ id }) => id))
  }

  /**
   * Everything that is wrong with the variants of a save. Each colour names those that it has once, and each of them with
   * its size. One size stands once in a colour, and one code once in the shop.
   */
  private async wrongVariants(
    sent: SentProduct,
    stored: StoredProduct,
    sizes: Set<string>,
    tx: Transaction,
  ): Promise<WrongField[]> {
    const own = new Set(variantIds([stored]))
    const codes = sent.colours.flatMap(({ variants }) => variants.map(({ code }) => code))
    // Variants that keep their codes take nobody's.
    const isKept = haveTheSameVariants(sent.colours, stored.colours)
    const others = isKept ? [] : (await this.catalogue.variantsWith(codes, tx)).filter(({ id }) => !own.has(id))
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
      for (const [nth, { sizeId, code }] of variants.entries()) {
        const say = (part: string, code: FieldCode) =>
          wrong.push({ field: `/colours/${at}/variants/${nth}/${part}`, code })
        if (!sizes.has(sizeId)) say('sizeId', 'unknown')
        if (takenSizes.has(sizeId)) say('sizeId', 'taken')
        if (takenCodes.has(code)) say('code', 'taken')
        takenSizes.add(sizeId)
      }
    }
    return wrong
  }

  /** A guide that is not there. And one that the product names and the save does not speak of at all: it was forgotten. */
  private async wrongSizeGuide(sent: SentProduct, stored: StoredProduct, tx: Transaction): Promise<WrongField[]> {
    const say = (code: FieldCode) => [{ field: '/sizeGuideId', code }]
    if (sent.sizeGuideId === undefined) return stored.sizeGuideId === null ? [] : say('missing')
    if (sent.sizeGuideId === null || sent.sizeGuideId === stored.sizeGuideId) return []
    if (await this.sizeGuides.one(sent.sizeGuideId, tx)) return []
    return say('unknown')
  }

  /**
   * Keeps the names and the order of the sizes as they were sent, if nobody has changed one since the list was opened. One
   * without an id is new. None is deleted: the list is always sent whole, so one that is missing in it was added by somebody
   * else meanwhile. The versions belong to the sizes, not to the list, so one save of it waits for the other before it reads.
   */
  async saveSizes(sent: SentSize[]): Promise<SizeList> {
    return await this.database.save('/sizes', async (tx) => {
      await this.catalogue.lockSizes(tx)
      const stored = await this.catalogue.sizes(tx)
      const missing = stored.filter(({ id }) => !sent.some((size) => size.id === id))

      const wrong: WrongField[] = []
      const taken = new Set(missing.map(({ name }) => withoutCapitals(name)))
      for (const [at, { name }] of sent.entries()) {
        if (taken.has(withoutCapitals(name))) wrong.push({ field: `/sizes/${at}/name`, code: 'taken' })
        taken.add(withoutCapitals(name))
      }
      wrong.push(...wrongTexts(sent, stored))
      const isAsOpened = stored.every(({ id, version }) =>
        sent.some((size) => size.id === id && size.version === version),
      )
      if (!namesEachOnce(sent, stored) || !isAsOpened) wrong.push({ field: '/sizes', code: 'changed' })
      if (wrong.length > 0) throw new Refusal(wrong)

      await this.catalogue.writeSizes(sent, tx)
      return await this.sizeList(tx)
    })
  }

  /** Puts the sizes into the shared list that are not there yet. `place` sorts them from small to large. */
  async addSizes(sizes: { name: string; place: number }[], tx: Transaction): Promise<void> {
    await this.catalogue.lockSizes(tx)
    const known = new Set((await this.catalogue.sizes(tx)).map(({ name }) => withoutCapitals(name)))
    const added = sizes.filter(({ name }) => !known.has(withoutCapitals(name)))
    if (added.length > 0) await this.catalogue.addSizes(added, tx)
  }

  /**
   * Writes a product with its colours and variants, without prices. Nobody has shown it yet. Gives back its id, and those of
   * the variants in this order.
   */
  async addProduct(
    texts: ProductTexts,
    colours: NewColour[],
    tx: Transaction,
  ): Promise<{ id: string; variantIds: string[] }> {
    mustHaveName(texts, 'a product')
    for (const colour of colours) mustHaveName(colour.texts, 'a colour')
    const sizes = new Map((await this.catalogue.sizes(tx)).map(({ id, name }) => [withoutCapitals(name), id]))
    const productId = await this.catalogue.addProduct(
      rowsOf(texts).map(([language, text]) => ({
        language,
        name: written(text.name),
        description: written(text.description),
      })),
      tx,
    )
    const named = colours.map(({ texts }) => ({
      texts: rowsOf(texts).map(([language, text]) => ({ language, name: written(text.name) })),
    }))
    const colourIds = await this.catalogue.writeColours(productId, named, tx)
    const variants = colours.flatMap((colour, at) =>
      colour.variants.map(({ size, code }) => {
        const sizeId = sizes.get(withoutCapitals(size))
        if (!sizeId) throw new Error(`no size "${size}" in the list of sizes`)
        const kept = variantCode.safeParse(code)
        if (!kept.success) throw new Error(`"${code}" is no code for a variant`)
        return { colourId: colourIds[at]!, sizeId, code: kept.data, forSale: true }
      }),
    )
    return { id: productId, variantIds: await this.writeVariants(variants, tx) }
  }

  /** Writes variants, and with each new one its stock line. Gives back their ids, in this order. */
  private async writeVariants(
    variants: Parameters<CatalogueRepository['writeVariants']>[0],
    tx: Transaction,
  ): Promise<string[]> {
    const ids = await this.catalogue.writeVariants(variants, tx)
    await this.stock.addLines(ids, tx)
    return ids
  }
}

/**
 * A save carries the whole list (decision 0029): it names each row that is stored once, and no other. What has no id is
 * new. False: one is missing, there twice, or not known here. None of these is ever taken for "delete it".
 */
export function namesEachOnce(sent: { id?: string }[], stored: { id: string }[]): boolean {
  const ids = sent.flatMap(({ id }) => id ?? [])
  return ids.length === stored.length && stored.every(({ id }) => ids.includes(id))
}

/**
 * Each category, or each collection, of a save that is not there. One that the product is in and the save does not name was
 * unticked. But a save that does not speak of them at all has forgotten them, and it may not empty them.
 */
async function wrongGroups(
  field: string,
  sent: string[] | undefined,
  stored: string[],
  groups: { known(ids: string[], tx: Transaction): Promise<Set<string>> },
  tx: Transaction,
): Promise<WrongField[]> {
  if (!sent) return stored.length > 0 ? [{ field, code: 'missing' }] : []
  // One in which the product is already is there. Most saves name no other.
  const known = new Set(stored)
  if (sent.every((id) => known.has(id))) return []
  for (const id of await groups.known(sent, tx)) known.add(id)
  return sent.flatMap((id, at) => (known.has(id) ? [] : [{ field: `${field}/${at}`, code: 'unknown' as const }]))
}

// ---- Texts ----

type TextRow<Field extends string> = { language: string } & Record<Field, string | null>

/** A text that is empty is missing, exactly like one that has no row. */
const textIn = <Field extends string>(rows: TextRow<Field>[], language: Language, field: Field): string | null =>
  rows.find((row) => row.language === language)?.[field] || null

/** The name in the main language. Null: it is missing. */
export const mainName = ({ texts }: { texts: TextRow<'name'>[] }) => textIn(texts, MAIN_LANGUAGE, 'name')

const inAllLanguages = (rows: TextRow<'name' | 'description'>[]): ProductText[] =>
  LANGUAGES.map((language) => ({
    language,
    name: textIn(rows, language, 'name'),
    description: textIn(rows, language, 'description'),
  }))

export const namesInAllLanguages = (rows: TextRow<'name'>[]): ColourText[] =>
  LANGUAGES.map((language) => ({ language, name: textIn(rows, language, 'name') }))

/** Whether these are the colours that are stored, in their order and with their names. */
const haveTheSameNames = (sent: { id?: string; texts: ColourText[] }[], stored: StoredProduct['colours']) =>
  isDeepStrictEqual(
    sent.map(({ id, texts }) => ({ id, texts })),
    stored.map(({ id, texts }) => ({ id, texts: namesInAllLanguages(texts) })),
  )

/** Whether each colour has the variants that are stored, whatever their order, with their codes, and for sale as before. */
function haveTheSameVariants(sent: { variants: SentVariant[] }[], stored: StoredProduct['colours']): boolean {
  const known = new Map(stored.flatMap(({ variants }) => variants.map((variant) => [variant.id, variant])))
  return sent.every(({ variants }) =>
    variants.every(({ id, code, forSale }) => {
      const kept = id === undefined ? undefined : known.get(id)
      return kept?.code === code && kept.forSale === forSale
    }),
  )
}

/** Reads texts in one language, takes a missing one from the main language and remembers where that happened. */
export class TextsIn {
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

  /** `names` are those of the product and the colour, each at its path. They stand in for a text that is missing. */
  pictures(stored: StoredPicture[], names: Record<string, string>, pathOf: (at: number) => string): ShopPicture[] {
    const instead = Object.values(names).join(' – ')
    const pictures = picturesIn(this.language, stored, instead)
    // Both names came from the main language, and so did what stands in for the text of a picture.
    if (Object.keys(names).every((path) => this.missing.includes(path))) {
      this.missing.push(...pictures.flatMap((one, at) => (one.text === instead ? [pathOf(at)] : [])))
    }
    return pictures
  }
}

/** A text of nothing but spaces is missing too. */
const written = (text: string | null | undefined) => text?.trim() || null

const rowsOf = <Text>(texts: Partial<Record<Language, Text>>) =>
  LANGUAGES.flatMap((language) => {
    const text = texts[language]
    return text ? [[language, text] as const] : []
  })

function mustHaveName(texts: ColourTexts, what: string): void {
  if (!written(texts[MAIN_LANGUAGE]?.name)) {
    throw new Error(`${what} needs a name in the main language, ${MAIN_LANGUAGE}`)
  }
}

// ---- In the shop ----

export function stateOf({ isShown, firstShownAt }: { isShown: boolean; firstShownAt: Date | null }): ProductState {
  if (isShown) return 'in-shop'
  return firstShownAt ? 'hidden' : 'not-shown'
}

type Sellable = { variants: { id: string; forSale: boolean }[]; pictures: unknown[] }

/**
 * What a colour needs before the shop can show it. This is the one place that says so. `prices` names the variants that have
 * one: in the currency that is asked for, or in any when the admin asks.
 */
function whatIsMissing(colour: Sellable, prices: ReadonlyMap<string, unknown>): ColourNeed[] {
  const missing: ColourNeed[] = []
  if (soldVariants(colour, prices).length === 0) missing.push('size-for-sale')
  if (colour.pictures.length === 0) missing.push('picture')
  return missing
}

/**
 * The one place that says what the shop shows: a colour that misses nothing, of a product that staff have shown. A list is cut
 * into pages in the database, so `sellable` in the repository asks there for the same as this and `whatIsMissing`.
 */
const isInShop = <Colour extends Sellable & { address: string | null }>(
  product: { isShown: boolean },
  colour: Colour,
  prices: Prices,
): colour is Colour & { address: string } =>
  product.isShown && colour.address !== null && whatIsMissing(colour, prices).length === 0

const coloursInShop = (product: WholeProduct, prices: Prices) =>
  product.colours.filter((colour) => isInShop(product, colour, prices))

/** For so many days after it was first shown a product is new. */
const NEW_FOR_DAYS = 30
/** What was first shown after this is new at `moment`. */
const newSince = (moment: Date) => new Date(moment.getTime() - NEW_FOR_DAYS * 24 * 60 * 60 * 1000)

/** The one place that says which label a product has. `colours` are those that the shop shows, `canBeBought` its variants. */
function labelOf(
  { firstShownAt, colours }: Pick<WholeProduct, 'firstShownAt' | 'colours'>,
  prices: Prices,
  canBeBought: ReadonlySet<string>,
  moment: Date,
): ProductLabel | null {
  const sizes = colours.flatMap((colour) => soldVariants(colour, prices))
  if (!sizes.some(({ id }) => canBeBought.has(id))) return 'sold-out'
  return firstShownAt !== null && firstShownAt > newSince(moment) ? 'new' : null
}

// ---- Sizes and prices ----

/** Prisma's types allow for no size. The table does not: each variant must have one. */
const sizeName = (size: WholeColour['variants'][number]['size']) => size!.name

const variantIds = (products: { colours: { variants: { id: string }[] }[] }[]) =>
  products.flatMap(({ colours }) => colours.flatMap(({ variants }) => variants.map(({ id }) => id)))

/** The variants that a buyer sees: those for sale that have a price today. */
const soldVariants = <Variant extends { id: string; forSale: boolean }>(
  { variants }: { variants: Variant[] },
  prices: ReadonlyMap<string, unknown>,
) => variants.filter(({ id, forSale }) => forSale && prices.has(id))

/** One entry for each currency, also where a variant has no price. */
const inEachCurrency = (amounts: Record<string, number> = {}): VariantPrice[] =>
  CURRENCIES.map((currency) => ({ currency, amount: amounts[currency] ?? null }))

/** The name in one language of each size in which a buyer can have one of these colours, by its id. */
const sizesOf = (colours: WholeColour[], prices: Prices, names: Map<string, string>) =>
  new Map(
    colours.flatMap((colour) =>
      soldVariants(colour, prices).map(({ sizeId, size }) => [sizeId, names.get(sizeId) ?? sizeName(size)]),
    ),
  )

/**
 * The lowest price is one that a buyer can have now: a sold-out size counts only when all are. Whether they differ is asked of all
 * of them, because a sold-out one stays on the page with its price.
 */
function priceOf(
  colour: WholeColour,
  prices: Prices,
  canBeBought: ReadonlySet<string>,
): Pick<PricedColour, 'lowestPrice' | 'samePrice'> {
  const all = soldVariants(colour, prices)
  const free = all.filter(({ id }) => canBeBought.has(id))
  const lowestPrice = (free.length > 0 ? free : all)
    .map(({ id }) => prices.get(id)!)
    .reduce((lowest, price) => (price.amount < lowest.amount ? price : lowest))
  return { lowestPrice, samePrice: all.every(({ id }) => prices.get(id)!.amount === lowestPrice.amount) }
}
