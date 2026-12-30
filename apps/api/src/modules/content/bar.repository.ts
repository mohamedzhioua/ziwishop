import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { BarOfCountry } from './bar.js'

/** The only code that reads or writes the bar. Its one row came with the migration that made the table. */
@Injectable()
export class BarRepository {
  constructor(private readonly database: Database) {}

  async whole(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    const bar = await orm.public.Bar.select('id', 'version').include('texts').first()
    if (!bar) throw new Error('The table bar has lost its row.')
    return bar
  }

  /** False: the bar is no longer in this version. One statement compares and raises, as for a product. */
  async raiseVersion(version: number, tx: Transaction): Promise<boolean> {
    return (await tx.orm.public.Bar.where({ version }).updateAndCount({ version: version + 1 })) === 1
  }

  async writeTexts(barId: string, countries: BarOfCountry[], tx: Transaction) {
    for (const { country, texts } of countries) {
      for (const { language, text } of texts) {
        await tx.orm.public.BarText.upsert({ create: { barId, country, language, text }, update: { text } })
      }
    }
  }
}
