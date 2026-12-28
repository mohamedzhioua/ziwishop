import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { Language } from '../../languages.js'

type NewTexts = { language: Language; name: string | null }[]
type ProductTexts = { language: Language; name: string | null; description: string | null }[]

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

  /** Null: from now on it names none. */
  async nameSizeGuide(id: string, sizeGuideId: string | null, tx: Transaction) {
    await tx.orm.public.Product.where({ id }).updateFirst({ sizeGuideId })
  }

  async addSizes(sizes: { name: string; place: number }[], tx: Transaction) {
    await tx.orm.public.Size.createAll(sizes)
  }

  /**
   * Gives each size its name, and its place in the order of this list. Where one of the two changes, the version goes up.
   * One without an id is new.
   */
  async writeSizes(sizes: { id?: string; name: string }[], tx: Transaction) {
    const { Size } = tx.orm.public
    const rows = await Size.select('id', 'version', 'name', 'place').all()
    const changed = sizes.flatMap(({ id, name }, at) => {
      const row = rows.find((row) => row.id === id)
      const place = at + 1
      return row && (row.name !== name || row.place !== place)
        ? [{ id: row.id, version: row.version + 1, name, place }]
        : []
    })
    // Two sizes may change names with each other, and the table takes no name twice, not even for a moment. So first
    // every old name goes away.
    for (const { id } of changed) await Size.where({ id }).updateFirst({ name: id })
    for (const { id, ...size } of changed) await Size.where({ id }).updateFirst(size)
    for (const [at, { id, name }] of sizes.entries()) if (!id) await Size.create({ name, place: at + 1 })
  }

  /** From the smallest to the largest. */
  async sizes(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Size.select('id', 'version', 'name')
      .orderBy([(size) => size.place.asc(), (size) => size.id.asc()])
      .all()
  }

  async isTaken(address: string, tx: Transaction): Promise<boolean> {
    return (await tx.orm.public.Colour.where({ address }).select('id').first()) !== null
  }

  /** One product with its texts, its colours with their variants, and its categories. Null: none has this id. */
  async product(id: string, tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Product.where({ id })
      .select('version', 'isShown', 'firstShownAt', 'sizeGuideId')
      .include('texts')
      .include('colours', (colour) =>
        colour
          .select('id', 'address')
          .include('texts')
          .include('variants', (variant) =>
            variant.select('id', 'sizeId', 'code', 'forSale').orderBy([(v) => v.size.place.asc(), (v) => v.id.asc()]),
          )
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
      .include('categories', (row) => row.select('categoryId').orderBy((row) => row.categoryId.asc()))
      .first()
  }

  /** Every product with what decides whether the shop shows it, the newest first. Or only those in one of these categories. */
  async outline(categoryIds?: string[]) {
    return await this.database.client.orm.public.Product.select('id', 'isShown')
      .include('colours', (colour) =>
        colour.select('id', 'address').include('variants', (variant) => variant.select('id', 'forSale')),
      )
      .with(
        (products) =>
          categoryIds && products.where(({ categories }) => categories.some((row) => row.categoryId.in(categoryIds))),
      )
      .orderBy((product) => product.id.desc())
      .all()
  }

  /** The products with these ids and all that belongs to them, the newest first. */
  async products(ids: string[]) {
    return await this.whole()
      .where((product) => product.id.in(ids))
      .all()
  }

  /** The product that has a colour at this address, and all that belongs to it. */
  async productAt(address: string) {
    // PostgreSQL keeps no zero byte in a text: it answers the question itself with an error.
    if (address.includes('\0')) return null
    const colour = await this.database.client.orm.public.Colour.where({ address }).select('productId').first()
    return colour && (await this.whole().where({ id: colour.productId }).first())
  }

  private whole() {
    return this.database.client.orm.public.Product.select('id', 'isShown', 'firstShownAt', 'sizeGuideId')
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
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
      .orderBy((product) => product.id.desc())
  }
}

export type WholeProduct = Awaited<ReturnType<CatalogueRepository['products']>>[number]
export type StoredProduct = NonNullable<Awaited<ReturnType<CatalogueRepository['product']>>>
