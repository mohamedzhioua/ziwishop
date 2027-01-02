import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LANGUAGES, type Language } from '../src/languages.js'
import { startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'

interface Text {
  language: Language
  text: string | null
}
interface Picture {
  id: string
  width: number
  height: number
  texts: Text[]
}
interface Product {
  id: string
  version: number
  texts: object[]
  colours: { id: string; texts: object[]; variants: object[]; pictures: Picture[] }[]
}

const jpeg = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#c03030' } })
  .jpeg()
  .toBuffer()
const nobody = '01900000-0000-7000-8000-000000000000'

/** All three languages, in the order of the answers. What is not given is missing. */
const words = (given: Partial<Record<Language, string>> = {}): Text[] =>
  LANGUAGES.map((language) => ({ language, text: given[language] ?? null }))
const names = (name: string) => LANGUAGES.map((language) => ({ language, name }))

// How a picture comes in and goes away stands in pictures.test.ts.
describe('the pictures in the save of a product', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  afterAll(() => app.close())

  const read = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
  const save = ({ id, version, texts, colours }: Product) =>
    app.inject({
      method: 'PUT',
      url: `/api/admin/ziwi/products/${id}`,
      payload: {
        version,
        texts,
        colours: colours.map(({ id, texts, variants, pictures }) => ({
          id,
          texts,
          variants,
          pictures: (pictures as Picture[] | undefined)?.map(({ id, texts }) => ({ id, texts })),
        })),
      },
    })
  const addPicture = async (colourId: string) => {
    const url = `/api/admin/ziwi/colours/${colourId}/pictures`
    const answer = await app.inject({ method: 'POST', url, headers: { 'content-type': 'image/jpeg' }, payload: jpeg })
    expect(answer.statusCode).toBe(201)
    return answer.json<Picture>().id
  }
  const takeAway = (id: string) => app.inject({ method: 'DELETE', url: `/api/admin/ziwi/pictures/${id}` })

  /** A product with one colour for each of these numbers, and that many pictures in it. */
  async function kaftan(...pictures: number[]) {
    const texts = LANGUAGES.map((language) => ({ language, name: 'Kaftan', description: null }))
    const added = await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', payload: { texts } })
    const colours = pictures.map((_, at) => ({ texts: names(`Colour ${at}`), variants: [] }))
    const payload = { version: 1, texts, colours }
    const { id } = added.json<Product>()
    const saved = await app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}`, payload })
    for (const [at, colour] of saved.json<Product>().colours.entries()) {
      for (let count = 0; count < pictures[at]!; count += 1) await addPicture(colour.id)
    }
    return await read(id)
  }
  /** The same product, with other pictures in one of its colours. */
  const withPictures = (product: Product, at: number, pictures: Picture[]): Product => ({
    ...product,
    colours: product.colours.with(at, { ...product.colours[at]!, pictures }),
  })
  const idsOf = (product: Product) => product.colours.map(({ pictures }) => pictures.map(({ id }) => id))

  it('stand on the page of the product under their own colour, without a text at first', async () => {
    const { colours } = await kaftan(2, 0)

    const picture = { id: expect.any(String) as string, width: 900, height: 600, texts: words() }
    expect(colours.map(({ pictures }) => pictures)).toEqual([[picture, picture], []])
  })

  it('keep the order and the texts that were sent, and an empty text is a missing one', async () => {
    const opened = await kaftan(3, 1)
    const [first, second, third] = opened.colours[0]!.pictures as [Picture, Picture, Picture]
    const sent = [
      { ...third, texts: words({ ar: ' من الخلف ', en: 'From behind' }).toReversed() },
      { ...first, texts: words({ fr: '  ' }) },
      second,
    ]
    const answer = await save(withPictures(opened, 0, sent))

    expect(answer.statusCode).toBe(200)
    const kept = answer.json<Product>()
    expect(kept.colours[0]!.pictures).toEqual([
      { ...third, texts: words({ ar: 'من الخلف', en: 'From behind' }) },
      first,
      second,
    ])
    expect(kept.colours[1]).toEqual(opened.colours[1])
    expect(await read(opened.id)).toEqual(kept)

    // A text that is taken away again is gone, and a new picture still comes last.
    expect((await save(withPictures(kept, 0, [first, third, second]))).statusCode).toBe(200)
    const last = await addPicture(opened.colours[0]!.id)
    const { colours } = await read(opened.id)
    expect(colours[0]!.pictures).toEqual([first, third, second, { ...first, id: last }])
  })

  it.each<[string, (pictures: Picture[], ofOther: Picture) => Picture[] | undefined, string]>([
    ['one is missing', ([first]) => [first!], 'changed'],
    ['one stands there twice', ([first, second]) => [first!, second!, first!], 'changed'],
    ['one is of another colour', (pictures, ofOther) => [...pictures, ofOther], 'changed'],
    ['one is not known', (pictures) => [...pictures, { ...pictures[0]!, id: nobody }], 'changed'],
    ['they are left out', () => undefined, 'missing'],
  ])('are refused at their colour when %s, and nothing is written', async (_, change, code) => {
    const opened = await kaftan(1, 2)
    const [other, colour] = opened.colours
    const pictures = change(colour!.pictures, other!.pictures[0]!)
    const texts = names('Coat').map((text) => ({ ...text, description: null }))
    const answer = await save({ ...withPictures(opened, 1, pictures!), texts })

    expect(answer.statusCode).toBe(409)
    expect(answer.json()).toMatchObject({ fields: [{ field: '/colours/1/pictures', code }] })
    expect(await read(opened.id)).toEqual(opened)
  })

  it('may be left out by a colour that has none, also by a new one', async () => {
    const opened = await kaftan(0)
    const [colour] = opened.colours
    const without = { ...colour!, pictures: undefined } as unknown as Product['colours'][number]
    const added = { ...without, id: undefined } as unknown as Product['colours'][number]
    const answer = await save({ ...opened, colours: [without, added] })

    expect(answer.statusCode).toBe(200)
    expect(idsOf(answer.json())).toEqual([[], []])
  })

  it('names a text that is too long, or that has no language, at its own field', async () => {
    const opened = await kaftan(2)
    const [first, second] = opened.colours[0]!.pictures as [Picture, Picture]
    const long = withPictures(opened, 0, [first, { ...second, texts: words({ ar: 'x'.repeat(501) }) }])
    const forgotten = withPictures(opened, 0, [first, { ...second, texts: words().slice(1) }])

    for (const [sent, field, code] of [
      [long, '/colours/0/pictures/1/texts/0/text', 'too-long'],
      [forgotten, '/colours/0/pictures/1/texts', 'not-valid'],
    ] as const) {
      const answer = await save(sent)
      expect(answer.statusCode).toBe(400)
      expect(answer.json()).toMatchObject({ fields: [{ field, code }] })
    }
  })

  it('refuse a save that does not know the picture somebody else added. Once it names that one, it is kept', async () => {
    const opened = await kaftan(1)
    const added = await addPicture(opened.colours[0]!.id)
    const typed = { ...opened, texts: LANGUAGES.map((language) => ({ language, name: 'Coat', description: null })) }

    expect((await save(typed)).json()).toMatchObject({ fields: [{ field: '/colours/0/pictures', code: 'changed' }] })
    // A new picture does not raise the version: what was typed on the old page is still good.
    const { pictures } = (await read(opened.id)).colours[0]!
    const answer = await save(withPictures(typed, 0, pictures))
    expect(answer.statusCode).toBe(200)
    expect(idsOf(answer.json())).toEqual([[opened.colours[0]!.pictures[0]!.id, added]])
  })

  it('never meet a picture that goes away in the middle of a save: one of the two waits for the other', async () => {
    for (const saveFirst of [true, false]) {
      const opened = await kaftan(2)
      const [first, second] = opened.colours[0]!.pictures as [Picture, Picture]
      const sent = withPictures(opened, 0, [{ ...second, texts: words({ en: 'From behind' }) }, first])
      const both = [() => save(sent), () => takeAway(second.id)]
      const hold = `SELECT id FROM product WHERE id = '${opened.id}' FOR UPDATE`
      const answers = await savesDuring(pool, hold, saveFirst ? both : both.toReversed())

      expect(answers.map(({ statusCode }) => statusCode)).toEqual(saveFirst ? [200, 204] : [204, 409])
      expect(idsOf(await read(opened.id))).toEqual([[first.id]])
    }
  })
})
