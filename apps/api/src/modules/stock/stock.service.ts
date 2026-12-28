import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { Refusal, type FieldCode, type WrongField } from '../../problem-details.js'
import type { StockHistory, StockLine } from './answers.js'
import { StockRepository } from './stock.repository.js'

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

  /** How many pieces there are of each of these variants, in this order. */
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

  /** So many new pieces of each variant came in, or so many of them are damaged. */
  async addOrTake(reason: 'received' | 'damaged', lines: StockLine[]): Promise<StockLine[]> {
    const refusedWith = reason === 'damaged' ? 'not-enough' : 'too-large'
    return await this.changeEach(lines, refusedWith, ({ variantId, pieces }, tx) =>
      this.stock.add(variantId, reason === 'damaged' ? -pieces : pieces, reason, tx),
    )
  }

  /** Somebody counted so many pieces of each variant, and had `seen` on the screen. */
  async count(lines: (StockLine & { seen: number })[]): Promise<StockLine[]> {
    return await this.changeEach(lines, 'changed', ({ variantId, seen, pieces }, tx) =>
      this.stock.set(variantId, seen, pieces, 'counted', tx),
    )
  }

  /**
   * Writes every line, or none of them when one is refused; `write` then gives back null. Gives back how many pieces each
   * variant has now, in the order of the lines.
   */
  private async changeEach<Line extends StockLine>(
    lines: Line[],
    refusedWith: FieldCode,
    write: (line: Line, tx: Transaction) => Promise<number | null>,
  ): Promise<StockLine[]> {
    return await this.database.save('/lines', async (tx) => {
      const now = new Map<string, number>()
      const wrong = new Map<number, WrongField>()
      // Every change takes the variants in the order of their ids. So two of them wait in line, never for each other.
      const inOrder = [...lines.entries()].sort(([, a], [, b]) => (a.variantId < b.variantId ? -1 : 1))
      for (const [at, line] of inOrder) {
        const pieces = await write(line, tx)
        if (pieces !== null) now.set(line.variantId, pieces)
        else if ((await this.stock.lines([line.variantId], tx)).length > 0) {
          wrong.set(at, { field: `/lines/${at}/pieces`, code: refusedWith })
        } else wrong.set(at, { field: `/lines/${at}/variantId`, code: 'unknown' })
      }
      if (wrong.size > 0) throw new Refusal(lines.flatMap((_, at) => wrong.get(at) ?? []))
      return lines.map(({ variantId }) => ({ variantId, pieces: now.get(variantId)! }))
    })
  }

  /** One page of what happened to a variant, the newest line first. Null: no variant has this id. */
  async history(variantId: string, page: number, size: number): Promise<StockHistory | null> {
    if ((await this.stock.lines([variantId])).length === 0) return null
    return { page, size, ...(await this.stock.history(variantId, page, size)) }
  }
}
