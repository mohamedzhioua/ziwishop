import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import { Database } from '../../database/database.js'
import { MAIN_LANGUAGE, type Language } from '../../languages.js'
import { CheckoutOver, Refusal, type WrongField } from '../../problem-details.js'
import { CatalogueService } from '../catalogue/catalogue.service.js'
import { StockService } from '../stock/stock.service.js'
import type { Bag, BagLine, BagProblem, Checkout } from './answers.js'
import { BagRepository, type StoredLine } from './bag.repository.js'
import { fingerprintOf } from './cookie.js'
import { markOf } from './mark.js'

const MOST_OF_A_VARIANT = 10
const MOST_IN_A_BAG = 30
const MINUTE = 60_000
/** So long a checkout holds its pieces. */
const HOLDS = 15 * MINUTE
/** And so long after that others have their turn. The job frees the pieces in the first of these minutes. */
const RESTS = 2 * MINUTE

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

/** A bag with nothing in it has no checkout. */
export class EmptyBag extends Refusal {
  constructor() {
    super([{ field: '/lines', code: 'missing' }])
  }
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
    const bag = await this.bags.idOf(fingerprintOf(cookie), country)
    const lines = bag === null ? [] : await this.bags.lines(bag)
    return await this.show(bag, lines, country, language, moment)
  }

  /** Puts so many more pieces into the bag. */
  async add(asked: Asked, { code, pieces }: Sent, moment: Date): Promise<Bag> {
    return await this.change(asked, code, (before) => before + pieces, moment)
  }

  /** From now on the bag has exactly so many pieces of this variant. With 0 it is taken out. */
  async set(asked: Asked, { code, pieces }: Sent, moment: Date): Promise<Bag> {
    return await this.change(asked, code, () => pieces, moment)
  }

  /**
   * Promises every piece of the bag, or none, and says what a purchase has to bring. The first time begins the 15 minutes.
   * Every other one keeps their end, also after a change of the bag. It is no change: the 30 days of the bag go on.
   */
  async checkout({ cookie, country, language }: Asked, moment: Date): Promise<Checkout> {
    return await this.database.save('', async (tx) => {
      // Two that open it at once wait here. So the second one finds the end that the first one has written.
      const bag = await this.bags.takeStored(fingerprintOf(cookie), country, tx)
      const lines = bag === null ? [] : await this.bags.lines(bag.id, tx)
      if (bag === null || lines.length === 0) throw new EmptyBag()
      const ends = endOf(bag.checkoutEnds, moment)

      const ids = lines.map(({ variantId }) => variantId)
      const { variants, inMainLanguage } = await this.catalogue.variantsFor(ids, country, language, moment, tx)
      const sold = lines.filter((_, at) => variants[at]!.price !== null)
      const missing = await this.stock.promise(bag.id, sold, ends, tx)
      const wrong = lines.flatMap(({ variantId }, at): WrongField[] => {
        if (variants[at]!.price === null) return [{ field: `/lines/${at}/code`, code: 'unknown' }]
        return missing.includes(variantId) ? [{ field: `/lines/${at}/pieces`, code: 'not-enough' }] : []
      })
      // Nothing of this is kept then, also no end: no minute of the buyer has begun.
      if (wrong.length > 0) throw new Refusal(wrong)
      if (ends !== bag.checkoutEnds) await this.bags.setCheckoutEnd(bag.id, ends, tx)

      // Every piece is promised to this bag by now, so no line has a problem.
      const shown = bagWith(
        variants.map((variant, at) => ({ ...variant, pieces: lines[at]!.pieces, problem: null })),
        country,
        inMainLanguage,
      )
      const seen = markOf({
        lines: lines.map((line, at) => ({ ...line, price: variants[at]!.price! })),
        total: shown.subtotal,
      })
      return { key: bag.id, seen, ends, bag: shown }
    })
  }

  private async change(
    { cookie, country, language }: Asked,
    code: string,
    piecesAfter: (before: number) => number,
    moment: Date,
  ): Promise<Bag> {
    const fingerprint = fingerprintOf(cookie)
    const variantId = await this.catalogue.variantWith(code)
    // Asked before the save, so that it holds its connection for a moment only. A bag promises nothing: whoever looks at it
    // is told what is so then.
    const holder = await this.bags.idOf(fingerprint, country)
    const { variants } = await this.look(holder, variantId === null ? [] : [variantId], country, language, moment)
    // A code that nobody has is told the same as one that is not sold here. So nobody finds out what is not shown yet.
    const now = variants[0] ?? NOT_SOLD

    const [bag, lines] = await this.database.save('/pieces', async (tx) => {
      // The order of all locks is in part 7: the bag, the variant, then the stock lines of what is given up.
      const bag = await this.bags.take(fingerprint, country, tx)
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
      if (variantId !== null && pieces !== before) {
        await this.bags.write(bag, variantId, pieces, tx)
        // What its checkout has promised was for another bag. The end of it stays, so nobody gets new minutes by a change.
        await this.stock.free(bag, tx)
      }
      return [bag, await this.bags.lines(bag, tx)] as const
    })
    return await this.show(bag, lines, country, language, moment)
  }

  private async show(
    bag: string | null,
    lines: StoredLine[],
    country: Country,
    language: Language,
    moment: Date,
  ): Promise<Bag> {
    if (lines.length === 0) return this.empty(country)
    const ids = lines.map(({ variantId }) => variantId)
    const { variants, inMainLanguage } = await this.look(bag, ids, country, language, moment)
    const shown = variants.map(({ free, ...variant }, at) => {
      const { pieces } = lines[at]!
      return { ...variant, pieces, problem: problemOf(pieces, { ...variant, free }) }
    })
    return bagWith(shown, country, inMainLanguage)
  }

  /** What the shop says of these variants, in this order, and how many of each are free for this bag. */
  private async look(bag: string | null, ids: string[], country: Country, language: Language, moment: Date) {
    const { variants, inMainLanguage } = await this.catalogue.variantsFor(ids, country, language, moment)
    const free = await this.stock.freeFor(bag, ids)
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

/**
 * The end of the promises of a checkout that opens at `moment`, when an earlier one had the end `before`. A second one keeps
 * it. After it others have two minutes, and then it begins anew.
 */
function endOf(before: Date | null, moment: Date): Date {
  if (before !== null && moment < before) return before
  const again = before === null ? moment : new Date(before.getTime() + RESTS)
  if (moment < again) throw new CheckoutOver(again)
  return new Date(moment.getTime() + HOLDS)
}

/** The paths of `inMainLanguage` begin with the place of a line. */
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
    inMainLanguage: inMainLanguage.map((path) => `/lines${path}`),
  }
}
