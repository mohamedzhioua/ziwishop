import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { CategoryText } from './answers.js'

/** The only code that reads or writes the categories themselves. Which products are in one, `CatalogueRepository` knows. */
@Injectable()
export class CategoriesRepository {
  constructor(private readonly database: Database) {}

  /** Until `tx` ends nobody else writes a category. Reading goes on, and so does putting a product into one. */
  async lock(tx: Transaction) {
    await tx.execute(tx.raw.sql`LOCK TABLE category IN SHARE ROW EXCLUSIVE MODE`.affectedCount().build())
  }

  /** All of them, and in each level the first one first. */
  async all(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return await orm.public.Category.select('id', 'version', 'parentId', 'address', 'place')
      .include('texts')
      .orderBy([(category) => category.place.asc(), (category) => category.id.asc()])
      .all()
  }

  /** Those of these ids that a category has. None of them goes away before `tx` ends. */
  async known(ids: string[], tx: Transaction): Promise<Set<string>> {
    const rows = await tx.orm.public.Category.where((category) => category.id.in(ids))
      .select('id')
      .forKeyShare()
      .all()
    return new Set(rows.map(({ id }) => id))
  }

  async add(category: { parentId: string | null; address: string; place: number }, tx: Transaction) {
    return (await tx.orm.public.Category.create(category)).id
  }

  async write(id: string, change: { version: number; place: number; parentId?: string | null }, tx: Transaction) {
    await tx.orm.public.Category.where({ id }).updateFirst(change)
  }

  async writeTexts(categoryId: string, texts: CategoryText[], tx: Transaction) {
    for (const { language, name } of texts) {
      await tx.orm.public.CategoryText.upsert({ create: { categoryId, language, name }, update: { name } })
    }
  }
}
