import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import { Database } from '../../database/database.js'
import { MAIN_LANGUAGE, type Language } from '../../languages.js'
import { Refusal, type WrongField } from '../../problem-details.js'
import { CatalogueService } from '../catalogue/catalogue.service.js'
import { StockService } from '../stock/stock.service.js'
import type { Bag, BagLine, BagProblem } from './answers.js'
import { BagRepository, type StoredLine } from './bag.repository.js'
import { fingerprintOf } from './cookie.js'

const MOST_OF_A_VARIANT = 10
const MOST_IN_A_BAG = 30

/** Whose bag, for which country, and in which language the answer is. */
export interface Asked {
  cookie: string
  country: Country
  language: Language
}
interface Sent {
  code: string
  pieces: number
}

/** A bag promises nothing: that begins with its checkout (docs/architecture/order-and-stock.md, part 7). */
@Injectable()
export class BagService {
  constructor(
    private readonly database: Database,
    private readonly bags: BagRepository,
    private readonly catalogue: CatalogueService,
    private readonly stock: StockService,
  ) {}

  /** The bag of a browser that has no cookie. Nobody has to ask the database for it. */
  empty(country: Country): Bag {
    return bagWith([], country, [])
  }

  /** What is in the bag, with the prices and the free pieces of `moment`. */
  async read({ cookie, country, language }: Asked, moment: Date): Promise<Bag> {
    const lines = await this.bags.linesOf(fingerprintOf(cookie), country)
    return await this.show(lines, country, language, moment)
  }

  /** Puts so many more pieces into the bag. */
  async add(asked: Asked, { code, pieces }: Sent, moment: Date): Promise<Bag> {
    return await this.change(asked, code, (before) => before + pieces, moment)
  }

  /** From now on the bag has exactly so many pieces of this variant. With 0 it is taken out. */
  async set(asked: Asked, { code, pieces }: Sent, moment: Date): Promise<Bag> {
    return await this.change(asked, code, () => pieces, moment)
  }

  private async change(
    { cookie, country, language }: Asked,
    code: string,
    piecesAfter: (before: number) => number,
    moment: Date,
  ): Promise<Bag> {
    const variantId = await this.catalogue.variantWith(code)
    // Asked before the save, so that it holds its connection for a moment only. A bag promises nothing: whoever looks at it
    // is told what is so then.
    const { variants } = await this.look(variantId === null ? [] : [variantId], country, language, moment)
    // A code that nobody has is told the same as one that is not sold here. So nobody finds out what is not shown yet.
    const now = variants[0] ?? NOT_SOLD

    const lines = await this.database.save('/pieces', async (tx) => {
      // The order of all locks is in part 7: the bag, then the variant. No stock line is needed.
      const bag = await this.bags.take(fingerprintOf(cookie), country, tx)
      const stored = await this.bags.lines(bag, tx)
      const before = stored.find((line) => line.variantId === variantId)?.pieces ?? 0
      const pieces = piecesAfter(before)
      // Fewer are always right, also of what is no longer sold.
      if (pieces > before) {
        const inBag = stored.reduce((sum, line) => sum + line.pieces, 0) - before + pieces
        const wrong = whatIsWrong(pieces, inBag, now)
        if (wrong.length > 0) throw new Refusal(wrong)
        // The new line will point to the variant. A file may hold that for a minute, and this does not wait for it.
        if (before === 0) await this.catalogue.holdVariant(variantId!, tx)
      }
      if (variantId !== null) await this.bags.write(bag, variantId, pieces, tx)
      return await this.bags.lines(bag, tx)
    })
    return await this.show(lines, country, language, moment)
  }

  private async show(lines: StoredLine[], country: Country, language: Language, moment: Date): Promise<Bag> {
    if (lines.length === 0) return this.empty(country)
    const ids = lines.map(({ variantId }) => variantId)
    const { variants, inMainLanguage } = await this.look(ids, country, language, moment)
    const shown = variants.map(({ free, ...variant }, at) => {
      const { pieces } = lines[at]!
      return { ...variant, pieces, problem: problemOf(pieces, { ...variant, free }) }
    })
    return bagWith(
      shown,
      country,
      inMainLanguage.map((path) => `/lines${path}`),
    )
  }

  /** What the shop says of these variants, in this order, and how many of each are free. */
  private async look(ids: string[], country: Country, language: Language, moment: Date) {
    const { variants, inMainLanguage } = await this.catalogue.variantsFor(ids, country, language, moment)
    const free = new Map(
      (await this.stock.linesOf(ids)).map(({ variantId, pieces, promised }) => [variantId, pieces - promised]),
    )
    return { variants: variants.map((variant, at) => ({ ...variant, free: free.get(ids[at]!) ?? 0 })), inMainLanguage }
  }
}

type Now = Pick<BagLine, 'price'> & { free: number }
const NOT_SOLD: Now = { price: null, free: 0 }

/** The one place that says why so many pieces of a variant cannot be bought. */
function problemOf(pieces: number, { price, free }: Now): BagProblem | null {
  if (price === null) return 'not-sold'
  if (free === 0) return 'sold-out'
  return free < pieces ? 'not-enough' : null
}

/** Everything that keeps so many pieces of a variant out of a bag that would then have `inBag` in all. */
function whatIsWrong(pieces: number, inBag: number, now: Now): WrongField[] {
  const problem = problemOf(pieces, now)
  // Alone: with more beside it, the answer would tell this code from one that nobody has.
  if (problem === 'not-sold') return [{ field: '/code', code: 'unknown' }]
  const wrong: WrongField[] = []
  if (pieces > MOST_OF_A_VARIANT) wrong.push({ field: '/pieces', code: 'too-large' })
  else if (problem === 'sold-out' || problem === 'not-enough') wrong.push({ field: '/pieces', code: 'not-enough' })
  // The empty field is the whole thing: not this number is too large, but the bag.
  if (inBag > MOST_IN_A_BAG) wrong.push({ field: '', code: 'too-large' })
  return wrong
}

function bagWith(lines: BagLine[], country: Country, inMainLanguage: string[]): Bag {
  const counted = lines.filter(({ problem }) => problem === null)
  return {
    lines,
    pieces: counted.reduce((sum, { pieces }) => sum + pieces, 0),
    subtotal: {
      amount: counted.reduce((sum, { pieces, price }) => sum + pieces * price!.amount, 0),
      currency: COUNTRIES[country].currency,
    },
    mainLanguage: MAIN_LANGUAGE,
    inMainLanguage,
  }
}
