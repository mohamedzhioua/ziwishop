import { Injectable } from '@nestjs/common'
import { MAIN_LANGUAGE } from '../../languages.js'
import { StockService } from '../stock/stock.service.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { namesInAllLanguages } from './catalogue.service.js'
import type { LowStockList } from './low-stock-answers.js'

/** What staff have to order again. The numbers come from `stock`, the names from here (decision 0025). */
@Injectable()
export class LowStockService {
  constructor(
    private readonly catalogue: CatalogueRepository,
    private readonly stock: StockService,
  ) {}

  /**
   * One page of the variants with fewer free pieces than their low level. Only what the shop offers can run out: a size that is no
   * longer sold and a product that is hidden, or not shown yet, warn nobody.
   */
  async list(page: number, size: number): Promise<LowStockList> {
    const { total, lines } = await this.stock.low(await this.catalogue.offSale(), page, size)
    const named = await this.catalogue.variants(lines.map(({ variantId }) => variantId))
    const variants = lines.map((line) => {
      const { code, size, colour } = named.find(({ id }) => id === line.variantId)!
      return {
        ...line,
        // Prisma's types allow for none of these three. The tables do not.
        productId: colour!.product!.id,
        productTexts: namesInAllLanguages(colour!.product!.texts),
        colourTexts: namesInAllLanguages(colour!.texts),
        size: size!.name,
        code,
      }
    })
    return { page, size, total, variants, mainLanguage: MAIN_LANGUAGE }
  }
}
