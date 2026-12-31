import { ApiProperty, type ApiPropertyOptions } from '@nestjs/swagger'
import { PAGE_SIZE } from '../../check-values.js'
import { COUNTRIES, type Country } from '../../countries.js'
import { CURRENCIES, type Currency } from '../../currencies.js'
import { LANGUAGES, type Language } from '../../languages.js'
import { CHECKOUT_BLOCKS, type CheckoutBlock } from '../../problem-details.js'
import { CountryDelivery, CountryReturn } from '../pricing/country-rule.js'
import { Money } from '../pricing/money.js'
import { StockLine } from '../stock/answers.js'
import { AdminFacts, Model, ShopFacts, ShopModel } from './facts-answers.js'
import { ShopSizeGuide } from './size-guide-answers.js'
import { ColourPicture } from './picture-answers.js'
import { ShopPicture } from './shop-picture.js'

/** The words for a product (GLOSSARY.md). Once staff have shown it, it is never "not shown yet" again. */
const PRODUCT_STATES = ['not-shown', 'in-shop', 'hidden'] as const
export type ProductState = (typeof PRODUCT_STATES)[number]

/** What a colour needs before the shop can show it. */
const COLOUR_NEEDS = ['size-for-sale', 'picture'] as const
export type ColourNeed = (typeof COLOUR_NEEDS)[number]

/** What the card of a product may say of it. One at most, and only when it is true. */
const PRODUCT_LABELS = ['sold-out', 'new'] as const
export type ProductLabel = (typeof PRODUCT_LABELS)[number]

const nullable = { type: String, nullable: true } as const
const language = { enum: LANGUAGES, enumName: 'Language' } as const
const currency = { enum: CURRENCIES, enumName: 'Currency' } as const
const state: ApiPropertyOptions = {
  enum: PRODUCT_STATES,
  enumName: 'ProductState',
  description: 'What staff said last. In the shop, buyers see each colour that misses nothing.',
}
const missing: ApiPropertyOptions = {
  enum: COLOUR_NEEDS,
  enumName: 'ColourNeed',
  isArray: true,
  description: 'What the shop needs before it can show this colour. A size for sale has a price today.',
}
const forSale: ApiPropertyOptions = {
  type: Boolean,
  description: 'False: it is no longer sold. The shop leaves it out, and nobody else gets its code.',
}

class List {
  @ApiProperty({ type: 'integer', example: 1 })
  page!: number

  @ApiProperty({ type: 'integer', example: 24, description: 'The most products on a page.' })
  size!: number

  @ApiProperty({ type: 'integer', example: 60, description: 'The products on all pages together.' })
  total!: number

  @ApiProperty({ ...language, description: 'The language whose text must always be there.' })
  mainLanguage!: Language
}

// ---- The shop: one language ----

const inMainLanguage: ApiPropertyOptions = {
  type: [String],
  example: ['/description'],
  description: 'The paths of the texts that are missing in the language asked for. They came from the main language.',
}

export class ColourLink {
  @ApiProperty({ type: String, example: 'merino-crew-neck-navy' })
  address!: string

  @ApiProperty({ type: String, example: 'Navy' })
  name!: string
}

export class PricedColour extends ColourLink {
  @ApiProperty({
    type: Money,
    description:
      'The lowest price among the sizes of this colour that can be bought now. When all are sold out, among all of them.',
  })
  lowestPrice!: Money

  @ApiProperty({
    type: Boolean,
    description: 'False: the sizes differ in price, the sold-out ones too, so a page writes "from".',
  })
  samePrice!: boolean
}

export class ShopVariant {
  @ApiProperty({
    type: String,
    example: 'M',
    description: 'The name of its size in the language asked for: its own there, or the one that all languages share.',
  })
  size!: string

  @ApiProperty({ type: String, example: 'CREW-NAVY-M' })
  code!: string

  @ApiProperty({ type: Money })
  price!: Money

  @ApiProperty({ type: Boolean, description: 'True: nobody can buy it now. How many pieces there are is not said.' })
  soldOut!: boolean

  @ApiProperty({
    type: Boolean,
    description:
      'True: it can be bought, but fewer pieces are free than the low level that staff set. Never together with `soldOut`. ' +
      'Neither number is said.',
  })
  fewLeft!: boolean
}

export class ShopColour extends PricedColour {
  @ApiProperty({ type: [ShopPicture], description: 'In the order of staff. There is always one.' })
  pictures!: ShopPicture[]

  @ApiProperty({ type: [ShopVariant], description: 'From the smallest size to the largest.' })
  variants!: ShopVariant[]

  @ApiProperty({
    type: ShopModel,
    nullable: true,
    description: 'Who wears this colour in its pictures. Null: not known.',
  })
  model!: ShopModel | null
}

export class ShopProduct {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'The same for each of its colours, in every country and language.',
  })
  id!: string

  @ApiProperty({ type: String, example: 'Merino crew-neck' })
  name!: string

  @ApiProperty(nullable)
  description!: string | null

  @ApiProperty({ type: ShopColour, description: 'The colour at the address asked for.' })
  colour!: ShopColour

  @ApiProperty({ type: ShopFacts })
  facts!: ShopFacts

  @ApiProperty({ type: [ColourLink] })
  otherColours!: ColourLink[]

  @ApiProperty({
    type: ShopSizeGuide,
    nullable: true,
    description: 'The measures of the garment, for the sizes that it has here. Null: there are none.',
  })
  sizeGuide!: ShopSizeGuide | null

  @ApiProperty({
    type: CountryDelivery,
    nullable: true,
    description:
      'What a delivery costs in this country. Null: nobody has said it yet, so a page says nothing about it.',
  })
  delivery!: CountryDelivery | null

  @ApiProperty({
    type: CountryReturn,
    nullable: true,
    description: 'What holds for a return in this country. Null: as with `delivery`.',
  })
  returnRule!: CountryReturn | null

  @ApiProperty({
    enum: CHECKOUT_BLOCKS,
    enumName: 'CheckoutBlock',
    isArray: true,
    description:
      'Why nobody can buy in this country yet, as a bag of it says too. Empty: one can. Only then do the facts for search ' +
      'engines name a price and "in stock".',
  })
  noCheckout!: CheckoutBlock[]

  @ApiProperty({ ...language, description: 'The language whose text must always be there.' })
  mainLanguage!: Language

  @ApiProperty(inMainLanguage)
  inMainLanguage!: string[]
}

/** A size as a card offers it: what a bag needs, and no more. */
export class CardSize {
  @ApiProperty({ type: String, example: 'M', description: 'The name of the size in the language asked for.' })
  size!: string

  @ApiProperty({ type: String, example: 'CREW-NAVY-M', description: 'The code that goes into a bag.' })
  code!: string

  @ApiProperty({
    type: Money,
    nullable: true,
    description: 'Null: it costs the lowest price of its colour, which the card shows.',
  })
  price!: Money | null

  @ApiProperty({ type: Boolean, description: 'True: no piece is free, so nobody can buy it now.' })
  soldOut!: boolean
}

export class ShopListedProduct {
  @ApiProperty({ type: String, example: 'Merino crew-neck' })
  name!: string

  @ApiProperty({
    enum: PRODUCT_LABELS,
    enumName: 'ProductLabel',
    nullable: true,
    description:
      '`sold-out`: no size of any colour below can be bought now. `new`: it is in the list of what is new. Null: neither.',
  })
  label!: ProductLabel | null

  @ApiProperty({ type: ShopPicture, description: 'The first one of the first colour below.' })
  picture!: ShopPicture

  @ApiProperty({ type: [PricedColour] })
  colours!: PricedColour[]

  @ApiProperty({
    type: [CardSize],
    description: 'Those of the first colour above, the one in the picture, from the smallest to the largest.',
  })
  sizes!: CardSize[]
}

export class ShopProductList extends List {
  @ApiProperty({ type: [ShopListedProduct], description: 'The one that was first shown last comes first.' })
  products!: ShopListedProduct[]

  @ApiProperty(inMainLanguage)
  inMainLanguage!: string[]
}

export class SoldColour {
  @ApiProperty({ type: String, example: 'merino-crew-neck-navy' })
  address!: string

  @ApiProperty({ enum: Object.keys(COUNTRIES), isArray: true, description: 'The countries that sell it.' })
  countries!: Country[]
}

export class CountryList {
  @ApiProperty({ enum: Object.keys(COUNTRIES) })
  country!: Country

  @ApiProperty({
    type: 'integer',
    example: 2,
    description: `How many pages it has there, of ${PAGE_SIZE} products each.`,
  })
  pages!: number
}

export class SoldCategory {
  @ApiProperty({ type: String, example: 'women-dresses' })
  address!: string

  @ApiProperty({ type: [CountryList], description: 'The countries where it has something to show.' })
  lists!: CountryList[]
}

export class SoldCollection extends SoldCategory {}

export class ShopAddresses {
  @ApiProperty({ type: [SoldColour], description: 'Every colour that a country sells, each once.' })
  colours!: SoldColour[]

  @ApiProperty({
    type: [CountryList],
    description: 'The pages of what is new. A country without anything new is not here.',
  })
  newPages!: CountryList[]

  @ApiProperty({ type: [SoldCategory], description: 'Every category that shows a product in a country, each once.' })
  categories!: SoldCategory[]

  @ApiProperty({
    type: [SoldCollection],
    description: 'Every collection that shows a product in a country, each once.',
  })
  collections!: SoldCollection[]
}

// ---- The admin: all three languages ----

export class ColourText {
  @ApiProperty(language)
  language!: Language

  @ApiProperty(nullable)
  name!: string | null
}

export class ProductText extends ColourText {
  @ApiProperty(nullable)
  description!: string | null
}

export class VariantPrice {
  @ApiProperty(currency)
  currency!: Currency

  @ApiProperty({
    type: 'integer',
    nullable: true,
    example: 1999,
    description:
      'In the smallest coin. Null: no price holds today, so the shop does not show the variant in this currency.',
  })
  amount!: number | null
}

export class AdminVariant {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, example: 'M' })
  size!: string

  @ApiProperty({ type: String, example: 'CREW-NAVY-M' })
  code!: string

  @ApiProperty({ type: [VariantPrice], description: 'One for each currency, also where there is none.' })
  prices!: VariantPrice[]

  @ApiProperty(forSale)
  forSale!: boolean
}

export class AdminColour {
  @ApiProperty({
    ...nullable,
    example: 'merino-crew-neck-navy',
    description: 'Null: nobody has shown the product since this colour was added. The next "show" makes one.',
  })
  address!: string | null

  @ApiProperty(missing)
  missing!: ColourNeed[]

  @ApiProperty({ type: [ColourText], description: 'One for each language, also where the text is missing.' })
  texts!: ColourText[]

  @ApiProperty({ type: [AdminVariant], description: 'From the smallest size to the largest.' })
  variants!: AdminVariant[]
}

export class AdminListedProduct {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty(state)
  state!: ProductState

  @ApiProperty({ type: [ProductText], description: 'One for each language, also where a text is missing.' })
  texts!: ProductText[]

  @ApiProperty({ type: [AdminColour] })
  colours!: AdminColour[]
}

export class AdminProductList extends List {
  @ApiProperty({ type: [AdminListedProduct], description: 'The newest first.' })
  products!: AdminListedProduct[]
}

export class Variant {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, format: 'uuid', description: 'Its size in the list that all products share.' })
  sizeId!: string

  @ApiProperty({ type: String, example: 'CREW-NAVY-M' })
  code!: string

  @ApiProperty({ type: [VariantPrice], description: 'One for each currency, also where there is none.' })
  prices!: VariantPrice[]

  @ApiProperty(forSale)
  forSale!: boolean
}

export class Colour {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty(missing)
  missing!: ColourNeed[]

  @ApiProperty({ type: [ColourText], description: 'One for each language, also where the text is missing.' })
  texts!: ColourText[]

  @ApiProperty({ type: [Variant], description: 'From the smallest size to the largest.' })
  variants!: Variant[]

  @ApiProperty({ type: Model, nullable: true, description: 'Who wears this colour in its pictures. Null: not known.' })
  model!: Model | null
  @ApiProperty({
    type: [ColourPicture],
    description: 'In the order in which the shop shows them. Each comes and goes with a route of its own.',
  })
  pictures!: ColourPicture[]
}

/** What the page of one product shows and saves. */
export class AdminProduct {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'Goes up with each save. A save sends back the one it opened.',
  })
  version!: number

  @ApiProperty(state)
  state!: ProductState

  @ApiProperty({ type: [ProductText], description: 'One for each language, also where a text is missing.' })
  texts!: ProductText[]

  @ApiProperty({ type: [Colour], description: 'In the order in which the shop shows them.' })
  colours!: Colour[]

  @ApiProperty({ type: AdminFacts })
  facts!: AdminFacts

  @ApiProperty({ ...nullable, format: 'uuid', description: 'Null: it names no size guide.' })
  sizeGuideId!: string | null

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'The ids of the categories that staff put it in. It is under those above them as well.',
  })
  categories!: string[]

  @ApiProperty({ type: [String], format: 'uuid', description: 'The ids of the collections that staff put it in.' })
  collections!: string[]

  @ApiProperty({
    type: [StockLine],
    description: 'The pieces of each variant above. They change with a route of their own, never with a save.',
  })
  stock!: StockLine[]

  @ApiProperty({ ...currency, isArray: true, description: 'A save gives each variant a price in each of them.' })
  currencies!: Currency[]

  @ApiProperty({ ...language, description: 'The language in which each name must always be there.' })
  mainLanguage!: Language
}

export class SizeText extends ColourText {}

export class Size {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'Goes up when a save changes its names or its place. A save sends back the one it opened.',
  })
  version!: number

  @ApiProperty({ type: String, example: 'M', description: 'It holds in each language in which the size has no other.' })
  name!: string

  @ApiProperty({
    type: [SizeText],
    description: 'One for each language, also where the size has no name of its own there.',
  })
  texts!: SizeText[]
}

export class SizeList {
  @ApiProperty({ type: [Size], description: 'From the smallest to the largest.' })
  sizes!: Size[]
}

export class CategoryText extends ColourText {}

export class Category {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'Goes up when a save changes it or its place. A save sends back the one it opened.',
  })
  version!: number

  @ApiProperty({
    ...nullable,
    format: 'uuid',
    description: 'The category that it stands under. Null: it stands at the top.',
  })
  parentId!: string | null

  @ApiProperty({ type: String, example: 'women-dresses', description: 'Made once. It stays when a name changes.' })
  address!: string

  @ApiProperty({ type: [CategoryText], description: 'One for each language, also where the text is missing.' })
  texts!: CategoryText[]
}

export class CategoryList {
  @ApiProperty({
    type: [Category],
    description: 'In the order of the menu, each right after the one that it stands under.',
  })
  categories!: Category[]

  @ApiProperty({ ...language, description: 'The language in which each name must always be there.' })
  mainLanguage!: Language
}

export class CollectionText extends ColourText {}

export class Collection {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'Goes up when a save changes it or its place. A save sends back the one it opened.',
  })
  version!: number

  @ApiProperty({ type: String, example: 'summer-linen', description: 'Made once. It stays when a name changes.' })
  address!: string

  @ApiProperty({ type: [CollectionText], description: 'One for each language, also where the text is missing.' })
  texts!: CollectionText[]
}

export class CollectionList {
  @ApiProperty({ type: [Collection], description: 'In the order of staff.' })
  collections!: Collection[]

  @ApiProperty({ ...language, description: 'The language in which each name must always be there.' })
  mainLanguage!: Language
}
