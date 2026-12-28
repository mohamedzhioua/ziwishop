import { Injectable } from '@nestjs/common'
import { Database } from '../../database/database.js'

/** Reads what the file with all products shows of the tables of this module. */
@Injectable()
export class ProductsFileRepository {
  constructor(private readonly database: Database) {}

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
