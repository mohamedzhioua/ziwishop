import { Injectable } from '@nestjs/common'
import { Database, lockInShop, type Transaction } from '../../database/database.js'
import type { Language } from '../../languages.js'
import type { PricingService } from '../pricing/pricing.service.js'
import type { SentSize } from './size-names.js'

type NewTexts = { language: Language; name: string | null }[]
type ProductTexts = { language: Language; name: string | null; description: string | null }[]
type Priced = ReturnType<PricingService['variantsWithPrice']>
type Products = Database['client']['orm']['public']['Product']
/** What a list of the shop is cut down to: one of these categories, this collection, what was first shown after this moment. */
export type Only = { categoryIds?: string[]; collectionId?: string; firstShownAfter?: Date }

/** The only code that reads or writes the tables of products, colours, sizes and variants. */
@Injectable()
export class CatalogueRepository {
  constructor(private readonly database: Database) {}

  async addProduct(texts: ProductTexts, tx: Transaction) {
    const { id } = await tx.orm.public.Product.create({})
    await tx.orm.public.ProductText.createAll(texts.map((text) => ({ ...text, productId: id })))
    return id
  }

  /** False: the product is no longer in this version. */
  async raiseVersion(id: string, version: number, tx: Transaction): Promise<boolean> {
    // One statement compares and raises (decision 0029). `updateFirst` would be two: it reads the row, then writes it.
    const raised = await tx.orm.public.Product.where((product) => product.id.eq(id))
      .where({ version })
      .updateAndCount({ version: version + 1 })
    return raised === 1
  }

  /**
   * Changes what a product keeps about the shop, not its version (decision 0029). That takes its row: a save of the product
   * waits until this is kept, and this waits for a save. Without a product with this id it does nothing.
   */
  async mark(id: string, marks: { isShown: boolean } | { firstShownAt: Date }, tx: Transaction) {
    await tx.orm.public.Product.where({ id }).updateAndCount(marks)
  }

  async hasColour(id: string): Promise<boolean> {
    return (await this.database.client.orm.public.Colour.where({ id }).select('id').first()) !== null
  }

  /** Takes the row of the product that has this colour, as `mark` does, for an action that writes nothing there. */
  async holdProductOf(colourId: string, tx: Transaction) {
    const { productId: id } = await tx.orm.public.Colour.where({ id: colourId }).select('productId').firstOrThrow()
    await tx.orm.public.Product.where({ id }).forNoKeyUpdate().select('id').first()
  }

  /** Writes the texts in these languages and leaves those in every other as they are. */
  async writeProductTexts(productId: string, texts: ProductTexts, tx: Transaction) {
    for (const { language, ...text } of texts) {
      await tx.orm.public.ProductText.upsert({ create: { productId, language, ...text }, update: text })
    }
  }

  /**
   * Gives each colour its names, and its place in the order of this list. One without an id is new and has no address yet.
   * Gives back their ids, in the same order.
   */
  async writeColours(productId: string, colours: { id?: string; texts: NewTexts }[], tx: Transaction) {
    const { Colour, ColourText } = tx.orm.public
    const ids: string[] = []
    for (const [at, { id, texts }] of colours.entries()) {
      const place = at + 1
      if (id) await Colour.where({ id }).updateFirst({ place })
      const colourId = id ?? (await Colour.create({ productId, place })).id
      for (const { language, name } of texts) {
        await ColourText.upsert({ create: { colourId, language, name }, update: { name } })
      }
      ids.push(colourId)
    }
    return ids
  }

  /** Gives each of these colours its address, in one order for the whole shop: see `writeVariants`. */
  async writeAddresses(colours: { id: string; address: string }[], tx: Transaction) {
    for (const { id, address } of colours.toSorted((a, b) => (a.address < b.address ? -1 : 1))) {
      await tx.orm.public.Colour.where({ id }).updateFirst({ address })
    }
  }

  /** The variants that have one of these codes, of whatever product. */
  async variantsWith(codes: string[], tx: Transaction) {
    return await tx.orm.public.Variant.where((variant) => variant.code.in(codes))
      .select('id', 'code', 'forSale')
      .all()
  }

  /**
   * Gives each variant its code, and says whether it is for sale. One without an id is new, in the colour and the size that
   * it names. Gives back their ids, in the same order.
   */
  async writeVariants(
    variants: { id?: string; colourId: string; sizeId: string; code: string; forSale: boolean }[],
    tx: Transaction,
  ): Promise<string[]> {
    const { Variant } = tx.orm.public
    const ids = new Map(variants.map(({ id, code }) => [code, id]))
    const rows = await this.variantsWith([...ids.keys()], tx)
    const toWrite = variants.filter(
      ({ id, code, forSale }) => !rows.some((row) => row.id === id && row.code === code && row.forSale === forSale),
    )
    // Two variants may change codes with each other. So first every old one goes away, as the names do in `writeSizes`.
    for (const { id } of toWrite) if (id) await Variant.where({ id }).updateFirst({ code: id })

    // Every save writes its codes in this one order. So two that bring the same ones wait in line, never for each other.
    toWrite.sort((a, b) => (a.code < b.code ? -1 : 1))
    for (const { id, colourId, sizeId, code, forSale } of toWrite) {
      if (id) await Variant.where({ id }).updateFirst({ code, forSale })
      else ids.set(code, (await Variant.create({ colourId, sizeId, code, forSale })).id)
    }
    return variants.map(({ code }) => ids.get(code)!)
  }

  /** Puts the product into each of these categories, and takes it out of every other. */
  async writeCategories(productId: string, categoryIds: string[], tx: Transaction) {
    const { ProductInCategory } = tx.orm.public
    await ProductInCategory.where({ productId }).deleteAll()
    await ProductInCategory.createAll([...new Set(categoryIds)].map((categoryId) => ({ productId, categoryId })))
  }

  /** Puts the product into each of these collections, and takes it out of every other. */
  async writeCollections(productId: string, collectionIds: string[], tx: Transaction) {
    const { ProductInCollection } = tx.orm.public
    await ProductInCollection.where({ productId }).deleteAll()
    await ProductInCollection.createAll(
      [...new Set(collectionIds)].map((collectionId) => ({ productId, collectionId })),
    )
  }

  /** Null: from now on it names none. */
  async nameSizeGuide(id: string, sizeGuideId: string | null, tx: Transaction) {
    await tx.orm.public.Product.where({ id }).updateFirst({ sizeGuideId })
  }

  /**
   * Until `tx` ends nobody else in this shop writes its sizes, and what is read of them from here on is what was kept last. The
   * rows are taken as well, for a writer that does not ask for the lock. Saves of products go on.
   */
  async lockSizes(tx: Transaction) {
    await lockInShop('sizes', tx)
    await tx.execute(tx.raw.sql`SELECT 1 FROM size ORDER BY id FOR NO KEY UPDATE`.affectedCount().build())
  }

  async addSizes(sizes: { name: string; place: number }[], tx: Transaction) {
    await tx.orm.public.Size.createAll(sizes)
  }

  /**
   * Gives each size its names, and its place in the order of this list. Where one of them changes, the version goes up. One
   * without an id is new.
   */
  async writeSizes(sizes: SentSize[], tx: Transaction) {
    const { Size, SizeText } = tx.orm.public
    const rows = await Size.select('id', 'version', 'name', 'place').include('texts').all()
    const changed = sizes.flatMap(({ id, name, texts = [] }, at) => {
      const row = rows.find((row) => row.id === id)
      const place = at + 1
      if (!row) return []
      const own = (language: string) => row.texts.find((text) => text.language === language)?.name ?? null
      const isNew = row.name !== name || row.place !== place || texts.some((text) => own(text.language) !== text.name)
      return isNew ? [{ id: row.id, version: row.version + 1, name, place }] : []
    })
    // Two sizes may change names with each other, and the table takes no name twice, not even for a moment. So first
    // every old name goes away.
    for (const { id } of changed) await Size.where({ id }).updateFirst({ name: id })
    for (const { id, ...size } of changed) await Size.where({ id }).updateFirst(size)
    for (const [at, { id, name, texts = [] }] of sizes.entries()) {
      const sizeId = id ?? (await Size.create({ name, place: at + 1 })).id
      if (id && !changed.some((size) => size.id === id)) continue
      for (const { language, name } of texts) {
        await SizeText.upsert({ create: { sizeId, language, name }, update: { name } })
      }
    }
  }

  /** From the smallest to the largest. */
  async sizes(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Size.select('id', 'version', 'name')
      .include('texts')
      .orderBy([(size) => size.place.asc(), (size) => size.id.asc()])
      .all()
  }

  /** The names that sizes have in each of these languages alone, by the id of the size. Without one, the shared name holds. */
  async sizeNamesIn<Asked extends Language>(
    languages: Asked[],
    tx?: Transaction,
  ): Promise<Record<Asked, Map<string, string>>> {
    const { orm } = tx ?? this.database.client
    const rows = await orm.public.SizeText.where((text) => text.language.in(languages))
      .select('sizeId', 'language', 'name')
      .all()
    const namesIn = (language: Asked) =>
      new Map(rows.flatMap((row) => (row.language === language && row.name ? [[row.sizeId, row.name] as const] : [])))
    return Object.fromEntries(languages.map((language) => [language, namesIn(language)])) as Record<
      Asked,
      Map<string, string>
    >
  }

  async isTaken(address: string, tx: Transaction): Promise<boolean> {
    return (await tx.orm.public.Colour.where({ address }).select('id').first()) !== null
  }

  /** One product with its texts, its colours with their variants, its categories and its collections. Null: none has this id. */
  async product(id: string, tx?: Transaction): Promise<StoredProduct | null> {
    return (await this.products([id], tx))[0] ?? null
  }

  /** Those of these products that are there, in no order. */
  async products(ids: string[], tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Product.where((product) => product.id.in(ids))
      .select('id', 'version', 'isShown', 'firstShownAt', 'sizeGuideId')
      .include('texts')
      .include('colours', (colour) =>
        colour
          .select('id', 'address')
          .include('texts')
          .include('variants', (variant) =>
            variant.select('id', 'sizeId', 'code', 'forSale').orderBy([(v) => v.size.place.asc(), (v) => v.id.asc()]),
          )
          .include('pictures', (picture) =>
            picture
              .select('id', 'width', 'height')
              .include('texts')
              .orderBy([(p) => p.place.asc(), (p) => p.id.asc()]),
          )
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
      .include('categories', (row) => row.select('categoryId').orderBy((row) => row.categoryId.asc()))
      .include('collections', (row) => row.select('collectionId').orderBy((row) => row.collectionId.asc()))
      .all()
  }

  /** The variants that staff have taken off sale: no longer sold, or of a product that is not in the shop. */
  async offSale(): Promise<string[]> {
    const variants = this.database.client.orm.public.Variant.select('id')
    // Two questions. With an "or" between them PostgreSQL plans for the worst and takes a second instead of a moment.
    const rows = await Promise.all([
      variants.where({ forSale: false }).all(),
      variants
        .where(({ colour }) => colour.some(({ product }) => product.some(({ isShown }) => isShown.eq(false))))
        .all(),
    ])
    return [...new Set(rows.flat().map(({ id }) => id))]
  }

  /** These variants with the names of their size, their colour and their product, in no order. */
  async variants(ids: string[]) {
    return await this.database.client.orm.public.Variant.where((variant) => variant.id.in(ids))
      .select('id', 'code', 'sizeId')
      .include('size', (size) => size.select('name'))
      .include('colour', (colour) =>
        colour
          .select('id')
          .include('texts')
          .include('product', (product) => product.select('id').include('texts')),
      )
      .all()
  }

  /**
   * One page of the products that the shop shows, and how many there are on all pages. The one that was first shown last comes
   * first. `priced` are the variants with a price in the currency that is asked for.
   */
  async shopPage(priced: Priced, page: number, size: number, only: Only) {
    const newest = this.inShop(priced, only).orderBy([
      (product) => product.firstShownAt.desc(),
      (product) => product.id.desc(),
    ])
    return await this.cut(newest, page, size)
  }

  /** How many products are on all pages of that list together. */
  async shopTotal(priced: Priced, only: Only): Promise<number> {
    return await this.count(this.inShop(priced, only))
  }

  private inShop(priced: Priced, { categoryIds, collectionId, firstShownAfter }: Only) {
    return this.database.client.orm.public.Product.where({ isShown: true })
      .where((product, { fns }) => {
        const own = this.sellable(priced).where((colour, fns) => fns.eq(colour.product_id, product.id))
        // `offset(0)` changes no answer, here and in `sellable`. With it PostgreSQL looks at one product after the other and
        // stops at its first size, instead of reading every price of the shop. Without the one in `sellable` a page takes
        // many seconds while PostgreSQL knows nothing of the tables yet, as after a backup is put back.
        return fns.exists(own.offset(0))
      })
      .with(
        (products) =>
          categoryIds && products.where(({ categories }) => categories.some((row) => row.categoryId.in(categoryIds))),
      )
      .with(
        (products) =>
          collectionId &&
          products.where(({ collections }) => collections.some((row) => row.collectionId.eq(collectionId))),
      )
      .with((products) => firstShownAfter && products.where((product) => product.firstShownAt.gt(firstShownAfter)))
  }

  /** The address of every colour that the shop shows, each once. `priced` as in `shopPage`. */
  async shopAddresses(priced: Priced): Promise<string[]> {
    const { product } = this.database.client.sql.public
    const shown = product.select('id').where((product, fns) => fns.eq(product.is_shown, true))
    const inShop = this.sellable(priced).where((colour, fns) => fns.in(colour.product_id, shown))
    return (await this.database.client.query(inShop.build())).map(({ address }) => address!)
  }

  /** Which categories, or which of these, have a product in the shop right in them. `priced` as in `shopPage`. */
  async filledCategories(priced: Priced, categoryIds?: string[]): Promise<Set<string>> {
    const all = this.inCategories(priced).distinct()
    const rows = categoryIds ? all.where((row, fns) => fns.in(row.category_id, categoryIds)) : all
    return new Set((await this.database.client.query(rows.build())).map((row) => row.category_id))
  }

  /** Every product of the shop with each category that staff put it in. `priced` as in `shopPage`. */
  async productsInCategories(priced: Priced): Promise<{ productId: string; categoryId: string }[]> {
    const rows = this.inCategories(priced).select('product_id')
    return (await this.database.client.query(rows.build())).map((row) => ({
      productId: row.product_id,
      categoryId: row.category_id,
    }))
  }

  /** The collection of each product of the shop, once for each that it is in. `priced` as in `shopPage`. */
  async collectionsOfProducts(priced: Priced): Promise<string[]> {
    const { product, product_in_collection } = this.database.client.sql.public
    const shown = product.select('id').where((product, fns) => fns.eq(product.is_shown, true))
    const rows = product_in_collection.select('collection_id').where((row, fns) => {
      const own = this.sellable(priced).where((colour, fns) => fns.eq(colour.product_id, row.product_id))
      return fns.and(fns.in(row.product_id, shown), fns.exists(own.offset(0)))
    })
    return (await this.database.client.query(rows.build())).map((row) => row.collection_id)
  }

  private inCategories(priced: Priced) {
    const { product, product_in_category } = this.database.client.sql.public
    const shown = product.select('id').where((product, fns) => fns.eq(product.is_shown, true))
    return product_in_category.select('category_id').where((row, fns) => {
      const own = this.sellable(priced).where((colour, fns) => fns.eq(colour.product_id, row.product_id))
      return fns.and(fns.in(row.product_id, shown), fns.exists(own.offset(0)))
    })
  }

  /**
   * The colours that miss nothing: what `whatIsMissing` and `isInShop` of the service say of one colour, as a question to the
   * database. The product must be shown as well. What the shop asks of a colour from now on goes into both, and into `WAYS`
   * of `test/shop-products.test.ts`, which sees it when the two do not say the same.
   */
  private sellable(priced: Priced) {
    const { colour, picture, variant } = this.database.client.sql.public
    return colour.select('address').where((colour, fns) => {
      const forSale = variant
        .select('id')
        .where((variant, fns) =>
          fns.and(fns.eq(variant.colour_id, colour.id), fns.eq(variant.for_sale, true), fns.in(variant.id, priced)),
        )
        .offset(0)
      const seen = picture
        .select('id')
        .where((picture, fns) => fns.eq(picture.colour_id, colour.id))
        .offset(0)
      return fns.and(fns.ne(colour.address, null), fns.exists(seen), fns.exists(forSale))
    })
  }

  /** One page of all products, the newest first, and how many there are. */
  async adminPage(page: number, size: number) {
    const { Product } = this.database.client.orm.public
    return await this.cut(
      Product.orderBy((product) => product.id.desc()),
      page,
      size,
    )
  }

  /** First the ids of one page, then these products with all that belongs to them, in the same order. */
  private async cut(sorted: Products, page: number, size: number) {
    const total = await this.count(sorted)
    // Prisma takes no larger number. A page that far away is empty in any case.
    const before = Math.min((page - 1) * size, Number.MAX_SAFE_INTEGER)
    const ids = (await sorted.select('id').offset(before).limit(size).all()).map(({ id }) => id)
    if (ids.length === 0) return { total, products: [] }
    const products = await this.whole()
      .where((product) => product.id.in(ids))
      .all()
    return { total, products: products.toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) }
  }

  private async count(products: Products): Promise<number> {
    return (await products.aggregate((all) => ({ total: all.count() }))).total
  }

  async idOfVariant(code: string): Promise<string | null> {
    return (await this.database.client.orm.public.Variant.where({ code }).select('id').first())?.id ?? null
  }

  /** The products of these variants, with all that belongs to them, in no order. */
  async productsOf(ids: string[], tx?: Transaction): Promise<WholeProduct[]> {
    return await this.whole(tx)
      .where((product) => product.colours.some((colour) => colour.variants.some((variant) => variant.id.in(ids))))
      .all()
  }

  /**
   * What rows that point to these variants take by themselves, but in the order of the ids and without waiting: PostgreSQL
   * refuses it at once (55P03).
   */
  async holdVariants(ids: string[], tx: Transaction): Promise<void> {
    await tx.orm.public.Variant.where((variant) => variant.id.in(ids))
      .select('id')
      .orderBy((variant) => variant.id.asc())
      .forKeyShare({ nowait: true })
      .all()
  }

  /** The product that has a colour at this address, and all that belongs to it. */
  async productAt(address: string) {
    // PostgreSQL keeps no zero byte in a text: it answers the question itself with an error.
    if (address.includes('\0')) return null
    const colour = await this.database.client.orm.public.Colour.where({ address }).select('productId').first()
    return colour && (await this.whole().where({ id: colour.productId }).first())
  }

  private whole(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return orm.public.Product.select('id', 'isShown', 'firstShownAt', 'sizeGuideId')
      .include('texts')
      .include('colours', (colour) =>
        colour
          .select('id', 'address')
          .include('texts')
          .include('variants', (variant) =>
            variant
              .select('id', 'sizeId', 'code', 'forSale')
              .include('size', (size) => size.select('name'))
              .orderBy([(v) => v.size.place.asc(), (v) => v.id.asc()]),
          )
          .include('pictures', (picture) =>
            picture
              .select('id', 'width', 'height')
              .include('texts')
              .orderBy([(p) => p.place.asc(), (p) => p.id.asc()]),
          )
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
  }
}

export type WholeProduct = NonNullable<Awaited<ReturnType<CatalogueRepository['productAt']>>>
export type StoredProduct = Awaited<ReturnType<CatalogueRepository['products']>>[number]
