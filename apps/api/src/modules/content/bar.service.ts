import { Injectable } from '@nestjs/common'
import { COUNTRIES, type Country } from '../../countries.js'
import { Database, type Transaction } from '../../database/database.js'
import { LANGUAGES, MAIN_LANGUAGE, type Language } from '../../languages.js'
import { Refusal } from '../../problem-details.js'
import { LONGEST_BAR, type Bar, type BarOfCountry } from './bar.js'
import { BarRepository } from './bar.repository.js'

@Injectable()
export class BarService {
  constructor(
    private readonly database: Database,
    private readonly bar: BarRepository,
  ) {}

  /** All of it, for staff. */
  async whole(tx?: Transaction): Promise<Bar> {
    const { version, texts } = await this.bar.whole(tx)
    const countries = (Object.keys(COUNTRIES) as Country[]).map((country) => ({
      country,
      texts: LANGUAGES.map((language) => ({ language, text: textIn(texts, country, language) })),
    }))
    return { version, countries, longest: LONGEST_BAR, mainLanguage: MAIN_LANGUAGE }
  }

  /** Keeps it as it was sent, if nobody has saved it since that version was opened. */
  async save({ version, countries }: { version: number; countries: BarOfCountry[] }): Promise<Bar> {
    return await this.database.save('/version', async (tx) => {
      // This comes first: from here on another save waits.
      if (!(await this.bar.raiseVersion(version, tx))) throw new Refusal([{ field: '/version', code: 'changed' }])
      const { id } = await this.bar.whole(tx)
      await this.bar.writeTexts(id, countries, tx)
      return await this.whole(tx)
    })
  }

  /**
   * What a buyer reads. An empty text falls back to the one in the main language, as every text does (decision 0023), and
   * never to the one of another country. Null: there is no bar.
   */
  async inShop(country: Country, language: Language): Promise<{ text: string | null; isInMainLanguage: boolean }> {
    const { texts } = await this.bar.whole()
    const asked = textIn(texts, country, language)
    const text = asked ?? textIn(texts, country, MAIN_LANGUAGE)
    return { text, isInMainLanguage: text !== asked }
  }
}

type Texts = Awaited<ReturnType<BarRepository['whole']>>['texts']

/** Null: nobody has written one, or it was emptied. */
const textIn = (texts: Texts, country: Country, language: Language) =>
  texts.find((text) => text.country === country && text.language === language)?.text ?? null
