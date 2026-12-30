import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { CollectionText } from './answers.js'

/** The only code that reads or writes the collections themselves. Which products are in one, `CatalogueRepository` knows. */
@Injectable()
export class CollectionsRepository {
  constructor(private readonly database: Database) {}

  /** Until `tx` ends nobody else writes a collection. Reading goes on, and so does putting a product into one. */
  async lock(tx: Transaction) {
    await tx.execute(tx.raw.sql`LOCK TABLE collection IN SHARE ROW EXCLUSIVE MODE`.affectedCount().build())
  }

  /** All of them, in the order of staff. */
  async all(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Collection.select('id', 'version', 'address', 'place')
      .include('texts')
      .orderBy([(collection) => collection.place.asc(), (collection) => collection.id.asc()])
      .all()
  }

  /** Those of these ids that a collection has. None of them goes away before `tx` ends. */
  async known(ids: string[], tx: Transaction): Promise<Set<string>> {
    const rows = await tx.orm.public.Collection.where((collection) => collection.id.in(ids))
      .select('id')
      .forKeyShare()
      .all()
    return new Set(rows.map(({ id }) => id))
  }

  async add(collection: { address: string; place: number }, tx: Transaction) {
    return (await tx.orm.public.Collection.create(collection)).id
  }

  async write(id: string, change: { version: number; place?: number }, tx: Transaction) {
    await tx.orm.public.Collection.where({ id }).updateFirst(change)
  }

  async writeTexts(collectionId: string, texts: CollectionText[], tx: Transaction) {
    for (const { language, name } of texts) {
      await tx.orm.public.CollectionText.upsert({ create: { collectionId, language, name }, update: { name } })
    }
  }
}
