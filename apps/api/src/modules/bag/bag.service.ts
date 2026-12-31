import { Injectable } from '@nestjs/common'
import { fingerprintOf, forgottenSince } from '../../bag-cookie.js'
import { COUNTRIES, type Country } from '../../countries.js'
import { Database, IN_THE_BACKGROUND, type Transaction } from '../../database/database.js'
import { eachInTurn } from '../../each-in-turn.js'
import { MAIN_LANGUAGE, type Language } from '../../languages.js'
import { CheckoutOver, NoCheckout, Refusal, type WrongField } from '../../problem-details.js'
import { CatalogueService, type ChosenVariant, type VariantNames } from '../catalogue/catalogue.service.js'
import { blocksOf, deliveryOf, type CountryRule } from '../pricing/country-rule.js'
import { CountryRulesService } from '../pricing/country-rules.service.js'
import type { Money } from '../pricing/money.js'
import { StockService } from '../stock/stock.service.js'
import type { Bag, BagLine, BagProblem, Checkout } from './answers.js'
import { BagRepository, type StoredLine } from './bag.repository.js'
import { markOf, type Seen } from './mark.js'

const MOST_OF_A_VARIANT = 10
const MOST_IN_A_BAG = 30
const MINUTE = 60_000
/** So long a checkout holds its pieces. */
const HOLDS = 15 * MINUTE
/**
 * And so long after that others have their turn. The job frees the pieces up to about 72 seconds after the
 * end: it is due each minute, and the list looks every 10 seconds for what is due, and every 2 for what is to do.
 */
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

/** A line of a bag as it is bought: which variant, how many of it, its names, those for staff, and the price of one piece. */
interface LineToBuy extends StoredLine, VariantNames {
  forStaff: VariantNames
  price: Money
}
/** What a buyer agrees to when they buy a bag. */
export interface BagToBuy extends Seen {
  lines: LineToBuy[]
  /** Its mark. */
  seen: string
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
    private readonly rules: CountryRulesService,
    private readonly stock: StockService,
  ) {}

  /** The bag of a browser that has no cookie. Nobody has to ask the database for it. */
  empty(country: Country): Bag {
    return bagWith([], country, null, [])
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
      const bag = await this.bags.takeStored({ fingerprint: fingerprintOf(cookie), country }, tx)
      const lines = bag === null ? [] : await this.bags.lines(bag.id, tx)
      if (bag === null || lines.length === 0) throw new EmptyBag()
      const rule = await this.ruleToBuyWith(country, tx)
      const ends = endOf(bag.checkoutEnds, moment)

      const now = await this.catalogue.variantsFor(idsOf(lines), country, language, moment, tx)
      const { variants, inMainLanguage } = now
      const sold = lines.filter((_, at) => variants[at]!.price !== null)
      const wrong = inTheWay(lines, variants, await this.stock.promise(bag.id, sold, ends, tx))
      // Nothing of this is kept then, also no end: no minute of the buyer has begun.
      if (wrong.length > 0) throw new Refusal(wrong)
      if (ends !== bag.checkoutEnds) await this.bags.setCheckoutEnd(bag.id, ends, tx)

      // Every piece is promised to this bag by now, so no line has a problem.
      const shown = bagWith(
        variants.map((variant, at) => ({ ...variant, pieces: lines[at]!.pieces, problem: null })),
        country,
        rule,
        inMainLanguage,
      )
      const { seen, returnDays, returnFee } = toBuy(lines, now, country, rule)
      const { addressNeeds } = COUNTRIES[country]
      return { key: bag.id, seen, ends, returnDays, returnFee, addressNeeds, bag: shown }
    })
  }

  /**
   * For a purchase: takes the bag with this key when it is that of this cookie, and then its variants, and says what is bought
   * with it at `moment`. Null: there is no such bag, or not any more. A line that is not sold is refused, as at the checkout.
   * What the bag has promised is not looked at. It works in the transaction of the caller, who writes the order.
   */
  async takeToBuy(
    { key, cookie, country, language }: Asked & { key: string },
    moment: Date,
    tx: Transaction,
  ): Promise<BagToBuy | null> {
    const bag = await this.bags.takeStored({ id: key, fingerprint: fingerprintOf(cookie), country }, tx)
    if (bag === null) return null
    const rule = await this.ruleToBuyWith(country, tx)
    const lines = await this.bags.lines(key, tx)
    // The lines of the order will point to them. A file may hold one for a minute, and this does not wait for it.
    await this.catalogue.holdVariants(idsOf(lines), tx)
    const now = await this.catalogue.variantsFor(idsOf(lines), country, language, moment, tx)
    const wrong = inTheWay(lines, now.variants, [])
    if (wrong.length > 0) throw new Refusal(wrong)
    return toBuy(lines, now, country, rule)
  }

  /** What this country asks for a delivery and a return. It is refused where nobody can buy yet. */
  private async ruleToBuyWith(country: Country, tx: Transaction): Promise<CountryRule> {
    const rule = await this.rules.ruleOf(country, tx)
    const why = blocksOf(country, rule)
    if (rule === null || why.length > 0) throw new NoCheckout(why)
    return rule
  }

  /** This bag was bought. The caller has taken it. */
  async takeAway(key: string, tx: Transaction): Promise<void> {
    await this.bags.takeAway(key, tx)
  }

  /**
   * Deletes each bag that nobody has changed for 30 days, and frees what it has promised. Each in a transaction of its own: a
   * bag takes its stock lines in their order, and two of them together would not. One that cannot be deleted stays, and the
   * others go.
   */
  async deleteOld(moment: Date): Promise<void> {
    const since = forgottenSince(moment)
    await eachInTurn(
      (behind) => this.bags.nextUnchanged(since, behind),
      async (ids) => {
        const remove = async (tx: Transaction) => {
          for (const id of ids) {
            if (!(await this.bags.takeUnchanged(id, since, tx))) continue
            await this.stock.free(id, tx)
            await this.bags.takeAway(id, tx)
          }
        }
        await this.database.save('', remove, 'ReadCommitted', IN_THE_BACKGROUND)
      },
    )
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
        if (before === 0) await this.catalogue.holdVariants([variantId!], tx)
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
    const { variants, inMainLanguage } = await this.look(bag, idsOf(lines), country, language, moment)
    const rule = await this.rules.ruleOf(country)
    const shown = variants.map(({ free, ...variant }, at) => {
      const { pieces } = lines[at]!
      return { ...variant, pieces, problem: problemOf(pieces, { ...variant, free }) }
    })
    return bagWith(shown, country, rule, inMainLanguage)
  }

  /** What the shop says of these variants, in this order, and how many of each are free for this bag. */
  private async look(bag: string | null, ids: string[], country: Country, language: Language, moment: Date) {
    const { variants, inMainLanguage } = await this.catalogue.variantsFor(ids, country, language, moment)
    const free = await this.stock.freeFor(bag, ids)
    return { variants: variants.map((variant, at) => ({ ...variant, free: free.get(ids[at]!) ?? 0 })), inMainLanguage }
  }
}

const idsOf = (lines: StoredLine[]) => lines.map(({ variantId }) => variantId)

/** Each line that keeps a bag from being bought: its variant is not sold here, or it is one of those with too few free pieces. */
export const inTheWay = (
  lines: Pick<StoredLine, 'variantId'>[],
  now: { price: Money | null }[],
  notEnough: string[],
): WrongField[] =>
  lines.flatMap(({ variantId }, at): WrongField[] => {
    if (now[at]!.price === null) return [{ field: `/lines/${at}/code`, code: 'unknown' }]
    return notEnough.includes(variantId) ? [{ field: `/lines/${at}/pieces`, code: 'not-enough' }] : []
  })

/**
 * What a buyer agrees to with these lines, each of which is sold. The one place that works it out, for the checkout and for the
 * purchase: so both make the same mark of the same thing.
 */
function toBuy(
  stored: StoredLine[],
  { variants, forStaff }: { variants: ChosenVariant[]; forStaff: VariantNames[] },
  country: Country,
  rule: CountryRule,
): BagToBuy {
  const lines = stored.map(({ variantId, pieces }, at) => {
    const { name, colour, size, price } = variants[at]!
    return { variantId, pieces, name, colour, size, forStaff: forStaff[at]!, price: price! }
  })
  const { returnDays, returnFee } = rule
  const agreed = { lines, ...withDelivery(costOf(lines, country), rule), returnDays, returnFee }
  return { ...agreed, seen: markOf(agreed) }
}

/** What so many pieces cost together. */
const costOf = (lines: { pieces: number; price: Money | null }[], country: Country): Money => ({
  amount: lines.reduce((sum, { pieces, price }) => sum + pieces * price!.amount, 0),
  currency: COUNTRIES[country].currency,
})

/** The delivery of pieces for so much, and both together. */
function withDelivery(pieces: Money, rule: CountryRule): { delivery: Money; total: Money } {
  const delivery = deliveryOf(rule, pieces.amount)
  return { delivery, total: { ...pieces, amount: pieces.amount + delivery.amount } }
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
function bagWith(lines: BagLine[], country: Country, rule: CountryRule | null, inMainLanguage: string[]): Bag {
  const counted = lines.filter(({ problem }) => problem === null)
  const subtotal = costOf(counted, country)
  const costs = counted.length > 0 && rule !== null ? withDelivery(subtotal, rule) : { delivery: null, total: null }
  return {
    lines,
    pieces: counted.reduce((sum, { pieces }) => sum + pieces, 0),
    subtotal,
    ...costs,
    noCheckout: lines.length > 0 ? blocksOf(country, rule) : [],
    mainLanguage: MAIN_LANGUAGE,
    inMainLanguage: inMainLanguage.map((path) => `/lines${path}`),
  }
}
