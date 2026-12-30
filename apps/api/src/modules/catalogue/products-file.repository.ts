import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { Place } from './products-import.js'

/** Reads what the file with all products needs of the tables of this module. */
@Injectable()
export class ProductsFileRepository {
  constructor(private readonly database: Database) {}

  /** Where each variant that has one of these codes stands, by its code. */
  async placesOf(codes: string[], tx: Transaction): Promise<Map<string, Place>> {
    const places = new Map<string, Place>()
    // A question takes at most 65,535 values, and a very long one is slow to plan.
    for (let from = 0; from < codes.length; from += 1_000) {
      const part = codes.slice(from, from + 1_000)
      const rows = await tx.orm.public.Variant.where((variant) => variant.code.in(part))
        .select('id', 'code', 'colourId')
        .include('colour', (colour) => colour.select('productId'))
        .all()
      // Prisma's types allow for no colour. The table does not.
      for (const { id, code, colourId, colour } of rows)
        places.set(code, { id, colourId, productId: colour!.productId })
    }
    return places
  }

  /**
   * So many products with all that belongs to them, the newest first: those that are older than the one with this id. It goes
   * on from an id and not from a number, so a product that somebody adds meanwhile pushes none onto two pages.
   */
  async page(size: number, before?: string) {
    const { Product } = this.database.client.orm.public
    const newest = Product.orderBy((product) => product.id.desc()).with(
      (products) => before && products.where((product) => product.id.lt(before)),
    )
    const ids = (await newest.select('id').limit(size).all()).map(({ id }) => id)
    if (ids.length === 0) return []
    return await Product.where((product) => product.id.in(ids))
      .select('id', 'isShown', 'firstShownAt', 'fit', 'origin')
      .include('texts')
      .include('fabric')
      .include('categories', (row) => row.include('category', (category) => category.select('address')))
      .include('colours', (colour) =>
        colour
          .select('id', 'modelHeight')
          .include('texts')
          .include('modelSize', (size) => size.select('name'))
          .include('variants', (variant) =>
            variant
              .select('id', 'code', 'forSale')
              .include('size', (size) => size.select('name'))
              .orderBy([(v) => v.size.place.asc(), (v) => v.id.asc()]),
          )
          .orderBy([(c) => c.place.asc(), (c) => c.id.asc()]),
      )
      .orderBy((product) => product.id.desc())
      .all()
  }
}

export type ProductInFile = Awaited<ReturnType<ProductsFileRepository['page']>>[number]
