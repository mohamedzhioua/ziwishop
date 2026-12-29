import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import { MAIN_LANGUAGE } from '../../languages.js'
import { Refusal, type FieldCode, type WrongField } from '../../problem-details.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { namesEachOnce, namesInAllLanguages } from './catalogue.service.js'
import type { Measure, SizeGuide, SizeGuideList } from './size-guide-answers.js'
import { SizeGuidesRepository, type SentSizeGuide, type StoredSizeGuide } from './size-guides.repository.js'

@Injectable()
export class SizeGuidesService {
  constructor(
    private readonly database: Database,
    private readonly catalogue: CatalogueRepository,
    private readonly sizeGuides: SizeGuidesRepository,
  ) {}

  async list(): Promise<SizeGuideList> {
    return { sizeGuides: (await this.sizeGuides.all()).map(inAnswer), mainLanguage: MAIN_LANGUAGE }
  }

  async add(sent: SentSizeGuide): Promise<SizeGuide> {
    return await this.database.save('/texts', async (tx) => {
      await this.refuseWrong(sent, [], tx)
      const id = await this.sizeGuides.add(tx)
      return await this.write(id, sent, tx)
    })
  }

  /** Keeps a guide as it was sent, if nobody has saved it since that version was opened. Null: none has this id. */
  async save(id: string, { version, ...sent }: SentSizeGuide & { version: number }): Promise<SizeGuide | null> {
    return await this.database.save('/version', async (tx) => {
      // This comes first. From here on another save of this guide waits, so what is read of it stays true.
      const raised = await this.sizeGuides.raiseVersion(id, version, tx)
      const stored = await this.sizeGuides.one(id, tx)
      if (!stored) return null
      if (!raised) throw new Refusal([{ field: '/version', code: 'changed' }])
      await this.refuseWrong(sent, stored.measures, tx)
      return await this.write(id, sent, tx)
    })
  }

  private async write(id: string, sent: SentSizeGuide, tx: Transaction): Promise<SizeGuide> {
    await this.sizeGuides.write(id, sent, tx)
    return inAnswer((await this.sizeGuides.one(id, tx))!)
  }

  /**
   * A save carries the whole table (decision 0029). So it names each stored measure once, and in each measure every size of
   * the table once. What is left out was forgotten: a cell is emptied with `null`.
   */
  private async refuseWrong({ measures }: SentSizeGuide, stored: Omit<Measure, 'texts'>[], tx: Transaction) {
    if (!namesEachOnce(measures, stored)) throw new Refusal([{ field: '/measures', code: 'changed' }])

    const known = new Set((await this.catalogue.sizes(tx)).map(({ id }) => id))
    const sizesOf = ({ measurements }: Pick<Measure, 'measurements'>) => measurements.map(({ sizeId }) => sizeId)
    const ofTable = new Set([...stored, ...measures].flatMap(sizesOf))
    const wrong: WrongField[] = []
    for (const [at, measure] of measures.entries()) {
      const taken = new Set<string>()
      for (const [nth, sizeId] of sizesOf(measure).entries()) {
        const say = (code: FieldCode) => wrong.push({ field: `/measures/${at}/measurements/${nth}/sizeId`, code })
        if (!known.has(sizeId)) say('unknown')
        if (taken.has(sizeId)) say('taken')
        taken.add(sizeId)
      }
      if (taken.size < ofTable.size) wrong.push({ field: `/measures/${at}/measurements`, code: 'missing' })
    }
    if (wrong.length > 0) throw new Refusal(wrong)
  }
}

const inAnswer = ({ id, version, texts, measures }: StoredSizeGuide): SizeGuide => ({
  id,
  version,
  texts: namesInAllLanguages(texts),
  measures: measures.map(({ id, texts, measurements }) => ({ id, texts: namesInAllLanguages(texts), measurements })),
})
