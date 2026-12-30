import { Injectable } from '@nestjs/common'
import type { Country } from '../../countries.js'
import { Database, type Transaction } from '../../database/database.js'

export interface StoredLine {
  variantId: string
  pieces: number
}

/** The only code that reads or writes the tables of the bags. */
@Injectable()
export class BagRepository {
  constructor(private readonly database: Database) {}

  /** What the bag of this cookie in this country has, in the order in which it was put in. */
  async linesOf(fingerprint: string, country: Country): Promise<StoredLine[]> {
    const bag = await this.database.client.orm.public.Bag.where({ fingerprint, country }).select('id').first()
    return bag ? await this.lines(bag.id) : []
  }

  /**
   * Takes the bag of this cookie in this country, and makes it when there is none. Gives back its id. Whoever changes the same
   * bag waits until this is kept, also when both make it: so what is read of it from here on stays true.
   */
  async take(fingerprint: string, country: Country, tx: Transaction): Promise<string> {
    // One statement. PostgreSQL lets a second one wait for the first, and then finds its row: no two bags, and no refusal.
    const { id } = await tx.orm.public.Bag.select('id').upsert({
      create: { fingerprint, country },
      update: { changedAt: new Date() },
      conflictOn: ['fingerprint', 'country'],
    })
    return id
  }

  async lines(bagId: string, tx?: Transaction): Promise<StoredLine[]> {
    const { orm } = tx ?? this.database.client
    return await orm.public.BagLine.where({ bagId })
      .select('variantId', 'pieces')
      .orderBy([(line) => line.addedAt.asc(), (line) => line.variantId.asc()])
      .all()
  }

  /** From now on the bag has so many pieces of this variant. With 0 it has no line for it. */
  async write(bagId: string, variantId: string, pieces: number, tx: Transaction): Promise<void> {
    const { BagLine } = tx.orm.public
    if (pieces === 0) await BagLine.where({ bagId, variantId }).deleteAll()
    else await BagLine.upsert({ create: { bagId, variantId, pieces }, update: { pieces } })
  }
}
