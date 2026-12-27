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

  /** Writes the texts in these languages and leaves those in every other as they are. */
  async writeProductTexts(productId: string, texts: ProductTexts, tx: Transaction) {
    for (const { language, ...text } of texts) {
      await tx.orm.public.ProductText.upsert({ create: { productId, language, ...text }, update: text })
    }
  }

  async addColour(colour: { productId: string; address: string; place: number }, texts: NewTexts, tx: Transaction) {
    const { id } = await tx.orm.public.Colour.create(colour)
    await tx.orm.public.ColourText.createAll(texts.map((text) => ({ ...text, colourId: id })))
    return id
  }

  /** Gives each colour its names, and its place in the order of this list. One without an id is new. */
  async writeColours(productId: string, colours: { id?: string; texts: NewTexts }[], tx: Transaction) {
    const { Colour, ColourText } = tx.orm.public
    for (const [at, { id, texts }] of colours.entries()) {
      const place = at + 1
      if (id) await Colour.where({ id }).updateFirst({ place })
      const colourId = id ?? (await Colour.create({ productId, place })).id
      for (const { language, name } of texts) {
        await ColourText.upsert({ create: { colourId, language, name }, update: { name } })
      }
    }
  }

  async addVariants(variants: { colourId: string; sizeId: string; code: string }[], tx: Transaction) {
    return await tx.orm.public.Variant.createAll(variants)
  }

  async addSizes(sizes: { name: string; place: number }[], tx: Transaction) {
    await tx.orm.public.Size.createAll(sizes)
  }

  /** Gives each size its name, and its place in the order of this list. One without an id is new. */
  async writeSizes(sizes: { id?: string; name: string }[], tx: Transaction) {
    const { Size } = tx.orm.public
    // Two sizes may change names with each other, and the table takes no name twice, not even for a moment. So first
    // every old name goes away.
    for (const { id } of sizes) if (id) await Size.where({ id }).updateFirst({ name: id })
    for (const [at, { id, name }] of sizes.entries()) {
      const size = { name, place: at + 1 }
      await (id ? Size.where({ id }).updateFirst(size) : Size.create(size))
    }
  }

  /** From the smallest to the largest. */
  async sizes(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Size.select('id', 'name')
      .orderBy([(size) => size.place.asc(), (size) => size.id.asc()])
      .all()
  }

  async isTaken(address: string, tx: Transaction): Promise<boolean> {
    return (await tx.orm.public.Colour.where({ address }).select('id').first()) !== null
  }

  /** One product with its texts and its colours. Null: none has this id. */
  async product(id: string, tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Product.where({ id })
      .select('version')
      .include('texts')
      .include('colours', (colour) =>
        colour
          .select('id')
          .include('texts')
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
      .first()
  }

  /** Every product with what decides whether the shop shows it, the newest first. */
  async outline() {
    return await this.database.client.orm.public.Product.select('id')
      .include('colours', (colour) =>
        colour.select('id', 'address').include('variants', (variant) => variant.select('id')),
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
    return this.database.client.orm.public.Product.select('id')
      .include('texts')
      .include('colours', (colour) =>
        colour
          .select('id', 'address')
          .include('texts')
          .include('variants', (variant) =>
            variant
              .select('id', 'code')
              .include('size', (size) => size.select('name'))
              .orderBy([(v) => v.size.place.asc(), (v) => v.id.asc()]),
          )
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
      .orderBy((product) => product.id.desc())
  }
}

export type WholeProduct = Awaited<ReturnType<CatalogueRepository['products']>>[number]
