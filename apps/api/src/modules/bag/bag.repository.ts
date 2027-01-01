import { Injectable } from '@nestjs/common'
import type { Country } from '../../countries.js'
import { Database, type Transaction } from '../../database/database.js'

export interface StoredBag {
  id: string
  /** Null: its checkout was never opened. */
  checkoutEnds: Date | null
}
export interface StoredLine {
  variantId: string
  pieces: number
}

/** The only code that reads or writes the tables of the bags. */
@Injectable()
export class BagRepository {
  constructor(private readonly database: Database) {}

  /** The id of the bag of this cookie in this country. Null: it has none here. */
  async idOf(fingerprint: string, country: Country): Promise<string | null> {
    const bag = await this.database.client.orm.public.Bag.where({ fingerprint, country }).select('id').first()
    return bag?.id ?? null
  }

  /**
   * Takes the bag as `take` does, but only one that is there, and without a change: its 30 days go on. With an `id` it takes
   * that one alone, and only when it is the bag of this cookie in this country.
   */
  async takeStored(
    bag: { id?: string; fingerprint: string; country: Country },
    tx: Transaction,
  ): Promise<StoredBag | null> {
    return await tx.orm.public.Bag.where(bag).select('id', 'checkoutEnds').forUpdate().first()
  }

  /** The first bag behind this one, by their ids, that nobody has changed since then. */
  async nextUnchanged(since: Date, behind: string): Promise<string[]> {
    const old = this.database.client.orm.public.Bag.where((bag) => bag.changedAt.lte(since)).where((bag) =>
      bag.id.gt(behind),
    )
    const next = await old
      .select('id')
      .orderBy((bag) => bag.id.asc())
      .limit(1)
      .all()
    return next.map(({ id }) => id)
  }

  /** Takes this bag when still nobody has changed it since then. False: somebody has, or it is gone. */
  async takeUnchanged(id: string, since: Date, tx: Transaction): Promise<boolean> {
    const bag = tx.orm.public.Bag.where({ id }).where((bag) => bag.changedAt.lte(since))
    return (await bag.select('id').forUpdate().first()) !== null
  }

  /** The bag goes, and its lines with it. */
  async takeAway(id: string, tx: Transaction): Promise<void> {
    await tx.orm.public.Bag.where({ id }).deleteAndCount()
  }

  async setCheckoutEnd(id: string, checkoutEnds: Date, tx: Transaction): Promise<void> {
    await tx.orm.public.Bag.where({ id }).updateAndCount({ checkoutEnds })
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
      conflictOn: ['shopId', 'fingerprint', 'country'],
    })
    return id
  }

  /** What a bag has, in the order in which it was put in. */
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
