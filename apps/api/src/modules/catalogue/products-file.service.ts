import { Readable } from 'node:stream'
import { Injectable } from '@nestjs/common'
import { keepShop } from '../../database/shop-pool.js'
import type { Language } from '../../languages.js'
import { PricingService } from '../pricing/pricing.service.js'
import { StockService } from '../stock/stock.service.js'
import { headLine, lineFor, SIGNS, UTF8_MARK, type Row } from './products-file.js'
import { ProductsFileRepository, type ProductInFile } from './products-file.repository.js'

/** So many products are read at a time. Only these stand in the memory. */
const AT_ONCE = 50

@Injectable()
export class ProductsFileService {
  constructor(
    private readonly products: ProductsFileRepository,
    private readonly pricing: PricingService,
    private readonly stock: StockService,
  ) {}

  /**
   * All products as a file for a spreadsheet, with the prices that hold at `moment`. It is written while it is sent, as fast
   * as it is taken. No transaction holds it together: that one would stay open as long as the slowest line needs.
   */
  file(language: Language, moment: Date): Readable {
    // Not in object mode: then it would read many parts ahead of whoever takes them.
    return Readable.from(keepShop(this.parts(language, moment)), { objectMode: false })
  }

  private async *parts(language: Language, moment: Date): AsyncGenerator<string> {
    const signs = SIGNS[language]
    // The head waits for the first products. So nothing was sent yet when the database does not answer.
    let part = UTF8_MARK + headLine(signs)
    let last: string | undefined
    do {
      const products = await this.products.page(AT_ONCE, last)
      for (const row of await this.rowsOf(products, moment)) part += lineFor(row, signs)
      yield part
      part = ''
      last = products.at(-1)?.id
    } while (last)
  }

  private async rowsOf(products: ProductInFile[], moment: Date): Promise<Row[]> {
    const ids = products.flatMap(({ colours }) => colours.flatMap(({ variants }) => variants.map(({ id }) => id)))
    const prices = await this.pricing.pricesInEachCurrency(moment, ids)
    const pieces = new Map((await this.stock.linesOf(ids)).map(({ variantId, pieces }) => [variantId, pieces]))
    return products.flatMap((product): Row[] => {
      if (product.colours.length === 0) return [{ product }]
      return product.colours.flatMap((colour): Row[] => {
        if (colour.variants.length === 0) return [{ product, colour }]
        return colour.variants.map((variant) => ({
          product,
          colour,
          variant,
          prices: prices.get(variant.id),
          pieces: pieces.get(variant.id),
        }))
      })
    })
  }
}
