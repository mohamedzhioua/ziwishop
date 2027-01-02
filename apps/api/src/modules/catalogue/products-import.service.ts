import { createHash } from 'node:crypto'
import { Injectable, RequestTimeoutException, ServiceUnavailableException } from '@nestjs/common'
import { checkWithZod } from '../../check-values.js'
import { Database, type Transaction } from '../../database/database.js'
import { Refusal, WrongValueException } from '../../problem-details.js'
import { StockService } from '../stock/stock.service.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { CatalogueService, type SentProduct } from './catalogue.service.js'
import { CategoriesRepository } from './categories.repository.js'
import { LONGEST_CELL, readCsv, type ProductsCsv } from './products-csv.js'
import { ProductsFileRepository } from './products-file.repository.js'
import type { ProductsImport } from './products-import-answers.js'
import {
  codesIn,
  Faults,
  ProductOver,
  productsIn,
  type Count,
  type Lists,
  type ProductInCsv,
} from './products-import.js'
import { BETWEEN } from './products-file.js'
import { savedProduct } from './saved-product.js'
import { withoutCapitals } from './size-names.js'

/** So many products are read with one question. A save of one refuses it when somebody has changed it since then. */
const AT_ONCE = 50

/**
 * It outlasts a form that waits for something else and holds its product meanwhile: a minute of work would be lost for one
 * save. All of it takes a little more than the minute that the admin waits, so nobody waits any more when it is given up.
 */
const LIMITS = { waits: 10_000, takes: 65_000, isLong: true }

const GONE = 'Whoever sent this file has gone.'

/** Ends a transaction of which nothing may stay, and carries what it found out. */
class GivenUp extends Error {
  constructor(readonly found: ProductsImport) {
    super('Only looked.')
  }
}

/** Brings the file with products back in: all of it, or nothing. */
@Injectable()
export class ProductsImportService {
  private isBusy = false

  constructor(
    private readonly database: Database,
    private readonly catalogue: CatalogueService,
    private readonly repository: CatalogueRepository,
    private readonly categories: CategoriesRepository,
    private readonly products: ProductsFileRepository,
    private readonly stock: StockService,
  ) {}

  /** Says what the file would change, and every fault in it. It does the same as `save` and then gives all of it up. */
  async look(bytes: Buffer, isAwaited: () => boolean): Promise<ProductsImport> {
    return await this.alone(async () => {
      const file = readCsv(bytes)
      try {
        const look = async (tx: Transaction) => {
          throw new GivenUp(await this.write(file, bytes, isAwaited, tx))
        }
        return await this.database.save('', look, 'ReadCommitted', LIMITS)
      } catch (error) {
        if (error instanceof GivenUp) return error.found
        throw error
      }
    })
  }

  /**
   * Keeps what the file says. It is refused with every fault, and also when what somebody was shown (`seen`) is not so any
   * more: another file, or one of its products was saved meanwhile. `isAwaited` is asked again and again: whoever has gone
   * was told nothing, so nothing may be kept.
   */
  async save(bytes: Buffer, seen: string, isAwaited: () => boolean): Promise<ProductsImport> {
    return await this.alone(async () => {
      const file = readCsv(bytes)
      const save = async (tx: Transaction) => {
        const found = await this.write(file, bytes, isAwaited, tx)
        if (found.seen !== seen) throw new Refusal([{ field: 'seen', code: 'changed' }])
        if (found.wrong.length > 0) throw new Refusal(found.wrong)
        return found
      }
      return await this.database.save('', save, 'ReadCommitted', LIMITS)
    })
  }

  /**
   * One file after the other, for all shops together: each may take the memory of a big one, and holds the products that it
   * changes. All shops share one thread here: two of the biggest at once took 58 seconds each, and the admin waits for 60.
   */
  private async alone<Result>(work: () => Promise<Result>): Promise<Result> {
    if (this.isBusy) throw new ServiceUnavailableException('Another file with products is being read.')
    this.isBusy = true
    try {
      return await work()
    } finally {
      this.isBusy = false
    }
  }

  private async write(
    file: ProductsCsv,
    bytes: Buffer,
    isAwaited: () => boolean,
    tx: Transaction,
  ): Promise<ProductsImport> {
    const faults = new Faults()
    const lists = await this.lists(tx)
    // Nothing limits how many categories a product is in. So the cell that names them all is never too long.
    const longest = Math.max(LONGEST_CELL, [...lists.categories.keys()].join(BETWEEN).length)
    const codes = codesIn(file, longest, faults)
    const known = [...codes.values()].filter((code) => code !== undefined)
    const places = await this.products.placesOf(known, tx)
    const seen = createHash('sha256').update(bytes)
    const found = { newProducts: 0, newVariants: 0, changedProducts: 0, changedPrices: 0 }
    const counts: Count[] = []

    for await (const { id, rows, stored, now } of this.withStored(productsIn(codes, places, faults), tx)) {
      if (!isAwaited()) throw new RequestTimeoutException(GONE)
      if (id !== undefined && !stored) {
        faults.say(rows[0]!.row, 'product', 'unknown')
        continue
      }
      if (stored) seen.update(`${stored.id} ${stored.version} `)

      const over = new ProductOver(stored, rows, lists, file.separator, faults)
      // A product that stays as it is does not go through the form: that one asks for a price where none was before.
      if (!over.isChanged || (await this.keep(id, over, now, tx))) counts.push(...over.counts)
      found.newVariants += over.newVariants
      found.changedPrices += over.changedPrices
      if (!stored) found.newProducts += 1
      else if (over.isChanged || over.counts.length > 0) found.changedProducts += 1
    }

    await this.count(counts, faults, tx)
    if (!isAwaited()) throw new RequestTimeoutException(GONE)
    return { ...found, wrong: faults.all, seen: seen.digest('hex') }
  }

  /**
   * Each product of the file with what is stored of it, and the moment when that was read. Null: nothing is, or it is new. A
   * file takes a minute. With the prices of its beginning, one that somebody saved since then would look like the old one.
   */
  private async *withStored(products: ProductInCsv[], tx: Transaction) {
    for (let from = 0; from < products.length; from += AT_ONCE) {
      const part = products.slice(from, from + AT_ONCE)
      const now = new Date()
      const stored = await this.catalogue.adminProducts(
        part.flatMap(({ id }) => id ?? []),
        now,
        tx,
      )
      const byId = new Map(stored.map((product) => [product.id, product]))
      for (const product of part) yield { ...product, stored: byId.get(product.id ?? '') ?? null, now }
    }
  }

  /** Sets the numbers of pieces, at the end: only now each new variant has an id. */
  private async count(counts: Count[], faults: Faults, tx: Transaction) {
    const places = await this.products.placesOf(
      counts.map(({ code }) => code),
      tx,
    )
    const lines = counts.map(({ code, seen, pieces }) => ({ variantId: places.get(code)!.id, seen, pieces }))
    const refused = new Map((await this.stock.import(lines, tx)).map(({ variantId, code }) => [variantId, code]))
    for (const { row, code } of counts) {
      const why = refused.get(places.get(code)!.id)
      // The old number is wrong when others changed it. When too many are promised, it is the new one.
      if (why) faults.say(row, why === 'changed' ? 'pieces' : 'pieces_new', why)
    }
  }

  /** Saves one product as the form does, with the version that was read. False: that was refused, and the faults say why. */
  private async keep(id: string | undefined, over: ProductOver, now: Date, tx: Transaction): Promise<boolean> {
    try {
      const sent = (await checkWithZod.transform(over.draft, { type: 'body', schema: savedProduct })) as SentProduct
      const productId = id ?? (await this.repository.addProduct(sent.texts, tx))
      const saved = await this.catalogue.saveProductIn(productId, sent, now, tx)
      // It was there when it was read.
      if (!saved) over.sayAgain({ field: '/version', code: 'changed' })
      return saved
    } catch (error) {
      if (!(error instanceof Refusal) && !(error instanceof WrongValueException)) throw error
      for (const fault of error.fields) over.sayAgain(fault)
      return false
    }
  }

  private async lists(tx: Transaction): Promise<Lists> {
    const { sizes } = await this.catalogue.sizeList(tx)
    const categories = await this.categories.all(tx)
    return {
      sizes: new Map(sizes.map(({ id, name }) => [withoutCapitals(name), id])),
      categories: new Map(categories.map(({ id, address }) => [address, id])),
    }
  }
}
