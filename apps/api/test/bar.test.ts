import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { COUNTRIES, type Country } from '../src/countries.js'
import { LANGUAGES, type Language } from '../src/languages.js'
import { startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

type Given = Partial<Record<Country, Partial<Record<Language, string>>>>
interface Bar {
  version: number
  countries: { country: Country; texts: { language: Language; text: string | null }[] }[]
  longest: number
}

/** The texts of all countries in all languages, in the order of the answers. What is not given is empty. */
const countries = (given: Given = {}): Bar['countries'] =>
  (Object.keys(COUNTRIES) as Country[]).map((country) => ({
    country,
    texts: LANGUAGES.map((language) => ({ language, text: given[country]?.[language] ?? null })),
  }))

// What a buyer sees of it is the test S3-bar-on-top of the shop front.
describe('the bar on top', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let atTheStart: Bar
  let version: number

  const bar = async () => (await app.inject('/api/admin/ziwi/bar')).json<Bar>()
  const save = (payload: object) => app.inject({ method: 'PUT', url: '/api/admin/ziwi/bar', payload })
  /** What the frame of a page says of the bar, and whether its text came in the main language. */
  async function shown(country: Country, language: Language) {
    const answer = await app.inject(`/api/shop/ziwi/frame?country=${country}&language=${language}`)
    const { bar, inMainLanguage } = answer.json<{ bar: string | null; inMainLanguage: string[] }>()
    return [bar, inMainLanguage]
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    atTheStart = await bar()
  })
  beforeEach(async () => {
    version = (await bar()).version
  })
  afterAll(() => app.close())

  it('has a place for a text in each country and language, and all are empty at the start', () => {
    expect(atTheStart).toEqual({ version: 1, countries: countries(), longest: 100, mainLanguage: 'en' })
  })

  it('is kept whole in one save. Each country shows its own text in the language that is asked for', async () => {
    const sent = countries({
      tn: { ar: 'التوصيل خلال يومين', fr: 'Livraison en 2 jours', en: 'Delivery in 2 days' },
      fr: { fr: ' Livraison en 4 jours ', en: 'Delivery in 4 days', ar: ' ' },
    })
    const answer = await save({ version, countries: sent.toReversed() })

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      ...atTheStart,
      version: version + 1,
      countries: countries({
        tn: { ar: 'التوصيل خلال يومين', fr: 'Livraison en 2 jours', en: 'Delivery in 2 days' },
        fr: { fr: 'Livraison en 4 jours', en: 'Delivery in 4 days' },
      }),
    })
    expect(await bar()).toEqual(answer.json())
    expect(await shown('tn', 'ar')).toEqual(['التوصيل خلال يومين', []])
    expect(await shown('tn', 'fr')).toEqual(['Livraison en 2 jours', []])
    expect(await shown('fr', 'fr')).toEqual(['Livraison en 4 jours', []])
    expect(await shown('gb', 'en')).toEqual([null, []])
  })

  it('shows the text in the main language where one is empty, never the one of another country', async () => {
    const texts = { fr: { en: 'Delivery in 4 days' }, tn: { fr: 'Livraison en 2 jours' } }
    expect((await save({ version, countries: countries(texts) })).statusCode).toBe(200)

    expect(await shown('fr', 'ar')).toEqual(['Delivery in 4 days', ['/bar']])
    // Tunisia has none in the main language, so there is no bar in the languages without a text.
    expect(await shown('tn', 'ar')).toEqual([null, []])
    expect(await shown('tn', 'en')).toEqual([null, []])
    expect(await shown('tn', 'fr')).toEqual(['Livraison en 2 jours', []])

    expect((await save({ version: version + 1, countries: countries() })).statusCode).toBe(200)
    expect(await shown('fr', 'ar')).toEqual([null, []])
  })

  it('takes a text of 100 letters and refuses a longer one at its field. Then nothing is written', async () => {
    const before = await bar()
    const answer = await save({
      version,
      countries: countries({ tn: { ar: 'New' }, fr: { fr: 'a'.repeat(101), en: ` ${'a'.repeat(100)} ` } }),
    })

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({
      type: '/problems/wrong-value',
      fields: [{ field: '/countries/1/texts/1/text', code: 'too-long' }],
    })
    expect(await bar()).toEqual(before)
  })

  it.each<[string, (whole: Bar['countries']) => unknown, string, string]>([
    ['a country', (whole) => whole.slice(1), '/countries', 'not-valid'],
    [
      'a language',
      ([tn, ...rest]) => [{ ...tn, texts: tn!.texts.slice(1) }, ...rest],
      '/countries/0/texts',
      'not-valid',
    ],
    [
      'a text',
      ([tn, ...rest]) => [{ ...tn, texts: [{ language: 'ar' }, ...tn!.texts.slice(1)] }, ...rest],
      '/countries/0/texts/0/text',
      'missing',
    ],
    ['all countries', () => undefined, '/countries', 'not-valid'],
  ])('refuses a save that leaves out %s: it was forgotten, not emptied', async (_, change, field, code) => {
    const before = await bar()
    const answer = await save({ version, countries: change(countries()) })

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ fields: [{ field, code }] })
    expect(await bar()).toEqual(before)
  })

  it('refuses the second of two people who opened the same version, and keeps what the first one wrote', async () => {
    const answers = await savesDuring(pool, 'SELECT id FROM bar FOR UPDATE', [
      () => save({ version, countries: countries({ gb: { en: 'First' } }) }),
      () => save({ version, countries: countries({ gb: { en: 'Second' } }) }),
    ])

    const [kept, refused] = answers.toSorted((a, b) => a.statusCode - b.statusCode)
    expect([kept!.statusCode, refused!.statusCode]).toEqual([200, 409])
    expect(refused!.json()).toMatchObject({
      type: '/problems/refused',
      fields: [{ field: '/version', code: 'changed' }],
    })
    expect(await bar()).toEqual(kept!.json())
  })
})
