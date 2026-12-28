import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { Measurement, SizeGuideText } from './size-guide-answers.js'

/** What staff say of a guide: its names, and its measures in their order. A measure without an id is new. */
export interface SentSizeGuide {
  texts: SizeGuideText[]
  measures: { id?: string; texts: SizeGuideText[]; measurements: Measurement[] }[]
}

/** The only code that reads or writes the size guides themselves. Which one a product names, `CatalogueRepository` knows. */
@Injectable()
export class SizeGuidesRepository {
  constructor(private readonly database: Database) {}

  /** The newest first. */
  async all() {
    return await this.whole()
      .orderBy((guide) => guide.id.desc())
      .all()
  }

  /** Null: none has this id. */
  async one(id: string, tx?: Transaction) {
    return await this.whole(tx).where({ id }).first()
  }

  async add(tx: Transaction): Promise<string> {
    return (await tx.orm.public.SizeGuide.create({})).id
  }

  /** False: the guide is no longer in this version. One statement compares and raises, as for a product. */
  async raiseVersion(id: string, version: number, tx: Transaction): Promise<boolean> {
    const raised = await tx.orm.public.SizeGuide.where((guide) => guide.id.eq(id))
      .where({ version })
      .updateAndCount({ version: version + 1 })
    return raised === 1
  }

  /** Writes the whole table. The caller has made sure that it names every measure and every size that is stored. */
  async write(sizeGuideId: string, { texts, measures }: SentSizeGuide, tx: Transaction) {
    const { Measure, Measurement, MeasureText, SizeGuideText } = tx.orm.public
    for (const { language, name } of texts) {
      await SizeGuideText.upsert({ create: { sizeGuideId, language, name }, update: { name } })
    }
    for (const [at, { id, texts, measurements }] of measures.entries()) {
      const place = at + 1
      if (id) await Measure.where({ id }).updateFirst({ place })
      const measureId = id ?? (await Measure.create({ sizeGuideId, place })).id
      for (const { language, name } of texts) {
        await MeasureText.upsert({ create: { measureId, language, name }, update: { name } })
      }
      await Measurement.where({ measureId }).deleteAll()
      await Measurement.createAll(measurements.map(({ sizeId, millimetres }) => ({ measureId, sizeId, millimetres })))
    }
  }

  private whole(tx?: Transaction) {
    const { orm } = tx ?? this.database.client
    return orm.public.SizeGuide.select('id', 'version')
      .include('texts')
      .include('measures', (measure) =>
        measure
          .select('id')
          .include('texts')
          .include('measurements', (one) =>
            one.select('sizeId', 'millimetres').orderBy([(m) => m.size.place.asc(), (m) => m.sizeId.asc()]),
          )
          .orderBy([(m) => m.place.asc(), (m) => m.id.asc()]),
      )
  }
}

export type StoredSizeGuide = NonNullable<Awaited<ReturnType<SizeGuidesRepository['one']>>>
