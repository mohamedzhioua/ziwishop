import { Injectable } from '@nestjs/common'
import { Database, IN_THE_BACKGROUND, type Transaction } from '../../database/database.js'
import { eachInTurn } from '../../each-in-turn.js'
import { Refusal, type FieldCode, type WrongField } from '../../problem-details.js'
import type { StockHistory, StockLine, StockReason } from './answers.js'
import { StockRepository, type NotSet } from './stock.repository.js'

/** What somebody sends about one variant. */
interface Sent {
  variantId: string
  pieces: number
}

/** So many stock lines the job takes in one transaction. */
const AT_ONCE = 50

@Injectable()
export class StockService {
  constructor(
    private readonly database: Database,
    private readonly stock: StockRepository,
  ) {}

  /** Gives each of these variants its stock line, with 0 pieces. One that has a line already keeps it as it is. */
  async addLines(variantIds: string[], tx: Transaction): Promise<void> {
    await this.stock.addLines(variantIds, tx)
  }

  /** The stock lines of these variants, in this order. */
  async linesOf(variantIds: string[], tx?: Transaction): Promise<StockLine[]> {
    const lines = new Map((await this.stock.lines(variantIds, tx)).map((line) => [line.variantId, line]))
    return variantIds.flatMap((id) => lines.get(id) ?? [])
  }

  /**
   * What the shop says of these variants. `canBeBought`: a piece is free, so a buyer can have it now. The others are sold
   * out. `fewLeft`: some are free, but fewer than the low level. How many is not said, but the bag refuses more than are free: so
   * whoever tries can find out, up to 10.
   */
  async forShop(variantIds: string[]): Promise<{ canBeBought: Set<string>; fewLeft: Set<string> }> {
    const lines = (await this.stock.lines(variantIds)).map((line) => ({ ...line, free: line.pieces - line.promised }))
    const idsOf = (some: typeof lines) => new Set(some.map(({ variantId }) => variantId))
    return {
      canBeBought: idsOf(lines.filter(({ free }) => free > 0)),
      fewLeft: idsOf(lines.filter(({ free, lowLevel }) => free > 0 && free < lowLevel)),
    }
  }

  /** So many new pieces of each of these variants came in, inside the transaction of the caller. */
  async receive(variantIds: string[], pieces: number, tx: Transaction): Promise<void> {
    for (const id of variantIds.toSorted()) {
      if (!(await this.stock.add(id, pieces, 'received', tx))) throw new Error(`${pieces} pieces cannot come in`)
    }
  }

  /**
   * One page of the variants with fewer free pieces than their low level, the sold-out ones first, and how many there are.
   * Whoever asks knows which ones do not count, such as those that are no longer sold: `leftOut`.
   */
  async low(leftOut: string[], page: number, size: number): Promise<{ total: number; lines: StockLine[] }> {
    return await this.stock.low(leftOut, page, size)
  }

  /** So many new pieces of each variant came in, or so many of them are damaged. A promised one cannot be damaged. */
  async addOrTake(reason: 'received' | 'damaged', lines: Sent[]): Promise<StockLine[]> {
    const refusedWith = reason === 'damaged' ? 'not-enough' : 'too-large'
    return await this.changeEach(lines, 'pieces', async ({ variantId, pieces }, tx) => {
      const isWritten = await this.stock.add(variantId, reason === 'damaged' ? -pieces : pieces, reason, tx)
      return isWritten ? undefined : refusedWith
    })
  }

  /** Somebody counted so many pieces of each variant, and had `seen` on the screen. */
  async count(lines: (Sent & { seen: number })[]): Promise<StockLine[]> {
    return await this.changeEach(
      lines,
      'pieces',
      async (line, tx) => (await this.setEach([line], 'counted', tx))[0]?.code,
    )
  }

  /**
   * A file says how many pieces there are of each variant, and which number stood in it before (`seen`). Inside the transaction
   * of the caller. Gives back the variants that were not changed, and why: they have another number by now (`changed`), or more
   * pieces than the new number are promised (`promised`).
   */
  async import(lines: (Sent & { seen: number })[], tx: Transaction): Promise<NotSet[]> {
    return await this.setEach(lines, 'imported', tx)
  }

  private async setEach(lines: (Sent & { seen: number })[], reason: StockReason, tx: Transaction): Promise<NotSet[]> {
    await this.stock.hold(
      lines.map(({ variantId }) => variantId),
      tx,
    )
    return await this.stock.setEach(lines, reason, tx)
  }

  /** Sets the low level of each variant, and had `seen` on the screen. */
  async setLowLevels(lines: { variantId: string; lowLevel: number; seen: number }[]): Promise<StockLine[]> {
    return await this.changeEach(lines, 'lowLevel', async ({ variantId, seen, lowLevel }, tx) =>
      (await this.stock.setLowLevel(variantId, seen, lowLevel, tx)) ? undefined : 'changed',
    )
  }

  /**
   * Writes every line, or none of them when one is refused; `write` then gives back why, and `field` is what was wrong.
   * Gives back what each variant has now, in the order of the lines.
   */
  private async changeEach<Line extends { variantId: string }>(
    lines: Line[],
    field: keyof Line & string,
    write: (line: Line, tx: Transaction) => Promise<FieldCode | undefined>,
  ): Promise<StockLine[]> {
    return await this.database.save('/lines', async (tx) => {
      const wrong = new Map<number, WrongField>()
      // Every change takes the variants in the order of their ids. So two of them wait in line, never for each other.
      const inOrder = [...lines.entries()].sort(([, a], [, b]) => (a.variantId < b.variantId ? -1 : 1))
      for (const [at, line] of inOrder) {
        const code = await write(line, tx)
        if (code === undefined) continue
        if ((await this.stock.lines([line.variantId], tx)).length > 0) {
          wrong.set(at, { field: `/lines/${at}/${field}`, code })
        } else wrong.set(at, { field: `/lines/${at}/variantId`, code: 'unknown' })
      }
      if (wrong.size > 0) throw new Refusal(lines.flatMap((_, at) => wrong.get(at) ?? []))
      return await this.linesOf(
        lines.map(({ variantId }) => variantId),
        tx,
      )
    })
  }

  /** One page of what happened to a variant, the newest line first. Null: no variant has this id. */
  async history(variantId: string, page: number, size: number): Promise<StockHistory | null> {
    if ((await this.stock.lines([variantId])).length === 0) return null
    return { page, size, ...(await this.stock.history(variantId, page, size)) }
  }

  // ---- Promised pieces: docs/architecture/order-and-stock.md, part 7 ----
  // A transaction calls at most one of `promise`, `handOver` and `free`, once, for one holder. Each takes its stock lines in
  // the order of their ids. A second call would begin again at the first id, and two such transactions could wait in a circle.

  /**
   * How many pieces of each of these variants this holder can have: what it has promised is free for it. Null: nobody in
   * particular. It counts what is so now and promises nothing.
   */
  async freeFor(holder: string | null, variantIds: string[]): Promise<Map<string, number>> {
    return new Map((await this.stock.freeFor(holder, variantIds)).map(({ variantId, free }) => [variantId, free]))
  }

  /**
   * From now on this holder, a bag, has exactly these pieces and nothing else, until then. What it has already is free for it,
   * and what is no longer asked for is given up: no `free` before it. Each variant stands in one line, with at least 1 piece.
   * Gives back the variants of which so many are not free: then the caller throws, so that
   * nothing of its transaction is kept. The caller holds the bag.
   */
  async promise(holder: string, lines: Sent[], until: Date, tx: Transaction): Promise<string[]> {
    const had = await this.hold(holder, lines, tx)
    return await this.makeExactly(holder, had, lines, until, tx)
  }

  /**
   * An order takes over what a bag has, also when its time is over. What is missing is promised now. None of it has an end any
   * more, so only `free` gives it up. The lines, and what comes back, are as with `promise`.
   */
  async handOver(bag: string, order: string, lines: Sent[], tx: Transaction): Promise<string[]> {
    const had = await this.hold(bag, lines, tx)
    if (had.length > 0) await this.stock.passOn(bag, order, tx)
    return await this.makeExactly(order, had, lines, null, tx)
  }

  /** Whatever this holder has is free again. The caller holds the bag or the order. */
  async free(holder: string, tx: Transaction): Promise<void> {
    const had = await this.hold(holder, [], tx)
    if (had.length > 0) await this.stock.giveUp(holder, [], tx)
  }

  /**
   * The job: every promise whose time is over at `moment` is free again. One that an order has taken over meanwhile stays. The
   * caller gives the moment, as with the end of a promise: so one clock judges both, and never that of the database. It takes
   * some lines after the others, each time in a transaction of its own, so that a buyer who wants one of them never waits long.
   * Lines that cannot be freed stay as they are, and those behind them are freed all the same.
   */
  async freeWhatRanOut(moment: Date): Promise<void> {
    await eachInTurn(
      (behind) => this.stock.ranOut(moment, behind, AT_ONCE),
      (variantIds) =>
        this.database.save(
          '',
          async (tx) => {
            await this.stock.hold(variantIds, tx)
            await this.stock.giveUpWhatRanOut(variantIds, moment, tx)
          },
          'ReadCommitted',
          IN_THE_BACKGROUND,
        ),
    )
  }

  /**
   * Takes the stock lines of what is asked for and of what this holder has, in one go: so nobody waits in a circle. Gives back
   * the variants of which it had pieces. The caller holds the bag or the order, so they can only become fewer: the job takes
   * them away, and nobody adds one. So what is not among them needs no statement.
   */
  private async hold(holder: string, lines: Sent[], tx: Transaction): Promise<string[]> {
    const had = await this.stock.heldBy(holder, tx)
    const variantIds = [...lines.map(({ variantId }) => variantId), ...had]
    if (variantIds.length > 0) await this.stock.hold(variantIds, tx)
    return had
  }

  /** `had`: what `hold` gave back. */
  private async makeExactly(
    holder: string,
    had: string[],
    lines: Sent[],
    until: Date | null,
    tx: Transaction,
  ): Promise<string[]> {
    const asked = lines.map(({ variantId }) => variantId)
    if (had.some((id) => !asked.includes(id))) await this.stock.giveUp(holder, asked, tx)
    const missing: string[] = []
    for (const { variantId, pieces } of lines) {
      if (!(await this.stock.promise(holder, variantId, pieces, until, tx))) missing.push(variantId)
    }
    return missing
  }
}
