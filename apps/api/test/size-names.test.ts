import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

type Names = Partial<Record<'ar' | 'fr' | 'en', string | null>>
interface Size {
  id?: string
  version?: number
  name: string
  texts?: { language: string; name: string | null }[]
}

const inEach = ({ ar = null, fr = null, en = null }: Names) => [
  { language: 'ar', name: ar },
  { language: 'fr', name: fr },
  { language: 'en', name: en },
]
const one = { ar: 'مقاس واحد', fr: 'Taille unique' }

// That the shop shows them is a case of the test D23-texts-per-language.
describe('the names of a size in each language', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  /** S, M and One size, the last one with an Arabic and a French name. */
  let stored: Size[]

  const save = (sizes: unknown) => app.inject({ method: 'PUT', url: '/api/admin/ziwi/sizes', payload: { sizes } })
  const kept = async () => (await app.inject('/api/admin/ziwi/sizes')).json<{ sizes: Size[] }>().sizes
  /** The list with other names in a language for the size at this place. */
  const named = (at: number, names: Names, sizes = stored) =>
    sizes.with(at, { ...sizes[at]!, texts: inEach({ ...(at === 2 && one), ...names }) })

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  beforeEach(async () => {
    await pool.query('TRUNCATE size CASCADE')
    const answer = await save([{ name: 'S' }, { name: 'M' }, { name: 'One size', texts: inEach(one) }])
    expect(answer.statusCode).toBe(200)
    stored = await kept()
  })
  afterAll(() => app.close())

  it('come back in all three languages, also where there is none, and an empty one is none', async () => {
    expect(stored.map(({ name, version, texts }) => ({ name, version, texts }))).toEqual([
      { name: 'S', version: 1, texts: inEach({}) },
      { name: 'M', version: 1, texts: inEach({}) },
      { name: 'One size', version: 1, texts: inEach(one) },
    ])

    const answer = await save(named(2, { ar: '  ', fr: ' Unique ' }))
    expect(answer.statusCode).toBe(200)
    expect((await kept())[2]).toMatchObject({ version: 2, texts: inEach({ fr: 'Unique' }) })
  })

  it('raise the version of their size alone, and only when one of them changes', async () => {
    expect((await save(stored)).json()).toEqual({ sizes: stored })
    expect((await save(named(1, { fr: 'Moyen' }))).json()).toEqual({
      sizes: named(1, { fr: 'Moyen' }).with(1, { ...stored[1]!, version: 2, texts: inEach({ fr: 'Moyen' }) }),
    })
  })

  it('are refused when somebody else changed one meanwhile, and what that one wrote stays', async () => {
    const other = await save(named(1, { fr: 'Moyen' }))
    const answer = await save(named(1, { ar: 'وسط' }))

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ type: '/problems/refused', fields: [{ field: '/sizes', code: 'changed' }] })
    expect({ sizes: await kept() }).toEqual(other.json())
  })

  it.each<[string, () => Size[], string[]]>([
    ['the shared name of another size', () => named(0, { fr: 'm' }), ['/sizes/0/texts/1/name']],
    ['the name of another size in it', () => named(1, { fr: ' taille UNIQUE' }), ['/sizes/2/texts/1/name']],
    [
      'the shared name of one that is new, which stands before it',
      () => [{ name: 'XS' }, ...named(1, { en: 'xs' })],
      ['/sizes/2/texts/2/name'],
    ],
    [
      'two of them at once, in two languages',
      () => named(0, { ar: 'M', en: 'One Size' }),
      ['/sizes/0/texts/0/name', '/sizes/0/texts/2/name'],
    ],
  ])('are refused at their field when one looks in its language like %s', async (_, sizes, fields) => {
    const answer = await save(sizes())

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({
      type: '/problems/refused',
      fields: fields.map((field) => ({ field, code: 'taken' })),
    })
    expect(await kept()).toEqual(stored)
  })

  it('may be the shared name of a size that has another one in that language, and the same in two languages', async () => {
    const small = named(0, { ar: 'صغير', fr: 'Petit', en: 'Petit' })
    expect((await save(named(1, { fr: 'S' }, small))).statusCode).toBe(200)
  })

  it('are never emptied by a save that forgot them', async () => {
    const { texts, ...forgotten } = stored[2]!
    expect(texts).toBeDefined()
    const answer = await save(stored.with(2, forgotten))

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ fields: [{ field: '/sizes/2/texts', code: 'missing' }] })
    expect(await kept()).toEqual(stored)
  })

  it.each([
    ['too long', inEach({ fr: 'Taille vraiment unique' }), '/texts/1/name', 'too-long'],
    ['without a letter or a digit', inEach({ fr: '–' }), '/texts/1/name', 'not-valid'],
    ['not in each language', inEach({ fr: 'Petit' }).slice(1), '/texts', 'not-valid'],
  ])('are named at their field when they are %s', async (_, texts, path, code) => {
    const answer = await save(stored.with(1, { ...stored[1]!, texts }))

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({
      type: '/problems/wrong-value',
      fields: [{ field: `/sizes/1${path}`, code }],
    })
    expect(await kept()).toEqual(stored)
  })

  it('two people cannot give the same one to two sizes at the same moment', async () => {
    const saves = [0, 1].map((at) => () => save(named(at, { fr: 'Moyen' })))
    const answers = await savesDuring(pool, 'SELECT id FROM size FOR UPDATE', saves)

    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409])
    expect((await kept()).filter(({ texts }) => texts![1]!.name === 'Moyen')).toHaveLength(1)
  })
})
