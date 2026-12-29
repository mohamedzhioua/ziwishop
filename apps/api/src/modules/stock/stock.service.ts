import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { Refusal, type FieldCode, type WrongField } from '../../problem-details.js'
import type { StockHistory, StockLine } from './answers.js'
import { StockRepository } from './stock.repository.js'

/** What somebody sends about one variant. */
interface Sent {
  variantId: string
  pieces: number
}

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

  /** Those of these variants that a buyer can have now. The others are sold out. */
  async canBeBought(variantIds: string[]): Promise<Set<string>> {
    const lines = await this.stock.lines(variantIds)
    return new Set(lines.filter(({ pieces }) => pieces > 0).map(({ variantId }) => variantId))
  }

  /** So many new pieces of each of these variants came in, inside the transaction of the caller. */
  async receive(variantIds: string[], pieces: number, tx: Transaction): Promise<void> {
    for (const id of variantIds.toSorted()) {
      if (!(await this.stock.add(id, pieces, 'received', tx))) throw new Error(`${pieces} pieces cannot come in`)
    }
  }

  /**
   * One page of the variants with fewer pieces than their low level, the sold-out ones first, and how many there are in all.
   * Whoever asks knows which ones do not count, such as those that are no longer sold: `leftOut`.
   */
  async low(leftOut: string[], page: number, size: number): Promise<{ total: number; lines: StockLine[] }> {
    return await this.stock.low(leftOut, page, size)
  }

  /** So many new pieces of each variant came in, or so many of them are damaged. */
  async addOrTake(reason: 'received' | 'damaged', lines: Sent[]): Promise<StockLine[]> {
    const refusedWith = reason === 'damaged' ? 'not-enough' : 'too-large'
    return await this.changeEach(lines, 'pieces', refusedWith, ({ variantId, pieces }, tx) =>
      this.stock.add(variantId, reason === 'damaged' ? -pieces : pieces, reason, tx),
    )
  }

  /** Somebody counted so many pieces of each variant, and had `seen` on the screen. */
  async count(lines: (Sent & { seen: number })[]): Promise<StockLine[]> {
    return await this.changeEach(lines, 'pieces', 'changed', ({ variantId, seen, pieces }, tx) =>
      this.stock.set(variantId, seen, pieces, 'counted', tx),
    )
  }

  /**
   * A file says how many pieces there are of each variant, and which number stood in it before (`seen`). Inside the transaction
   * of the caller. Gives back the variants that have another number by now, because some were sold: those were not changed.
   */
  async import(lines: (Sent & { seen: number })[], tx: Transaction): Promise<string[]> {
    const changed = await this.stock.setEach(lines, 'imported', tx)
    return lines.map(({ variantId }) => variantId).filter((id) => !changed.has(id))
  }

  /** Sets the low level of each variant, and had `seen` on the screen. */
  async setLowLevels(lines: { variantId: string; lowLevel: number; seen: number }[]): Promise<StockLine[]> {
    return await this.changeEach(lines, 'lowLevel', 'changed', ({ variantId, seen, lowLevel }, tx) =>
      this.stock.setLowLevel(variantId, seen, lowLevel, tx),
    )
  }

  /**
   * Writes every line, or none of them when one is refused; `write` then gives back false, and `field` is what was wrong.
   * Gives back what each variant has now, in the order of the lines.
   */
  private async changeEach<Line extends { variantId: string }>(
    lines: Line[],
    field: keyof Line & string,
    refusedWith: FieldCode,
    write: (line: Line, tx: Transaction) => Promise<boolean>,
  ): Promise<StockLine[]> {
    return await this.database.save('/lines', async (tx) => {
      const wrong = new Map<number, WrongField>()
      // Every change takes the variants in the order of their ids. So two of them wait in line, never for each other.
      const inOrder = [...lines.entries()].sort(([, a], [, b]) => (a.variantId < b.variantId ? -1 : 1))
      for (const [at, line] of inOrder) {
        if (await write(line, tx)) continue
        if ((await this.stock.lines([line.variantId], tx)).length > 0) {
          wrong.set(at, { field: `/lines/${at}/${field}`, code: refusedWith })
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
}
