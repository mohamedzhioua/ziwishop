import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { addPicture, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Picture {
  path: string
  width: number
  height: number
  text: string
}

// That a colour without a picture is not in the shop stands in hidden-products.test.ts, and for the lists in
// shop-products.test.ts.
describe('the pictures of a colour in the shop', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = async (address: string, language: string) => {
    const answer = await app.inject(`/api/shop/ziwi/products/${address}?country=tn&language=${language}`)
    expect(answer.statusCode).toBe(200)
    return answer.json<{ colour: { pictures: Picture[] }; inMainLanguage: string[] }>()
  }
  const idOf = async (address: string) =>
    (await pool.query<{ id: string }>('SELECT id FROM colour WHERE address = $1', [address])).rows[0]!.id
  const write = (id: string, language: string, text: string | null) =>
    pool.query('INSERT INTO picture_text (picture_id, language, text) VALUES ($1, $2, $3)', [id, language, text])

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const colour = (en: string, ar: string) => ({
      ...plainProduct(en).colours[0]!,
      texts: { en: { name: en }, ar: { name: ar } },
    })
    const texts = { en: { name: 'Coat' }, ar: { name: 'معطف' } }
    await fillIn(app, plainProduct('Coat', { texts, colours: [colour('Blue', 'أزرق'), colour('Red', 'أحمر')] }))
  })
  afterAll(() => app.close())

  it('come in the order of staff, each with its true size, and only those of the colour that is asked for', async () => {
    const [blue, red] = [await idOf('coat-blue'), await idOf('coat-red')]
    const before = (await ask('coat-blue', 'en')).colour.pictures
    expect(before).toMatchObject([{ width: 800, height: 1000 }])
    const second = await addPicture(app, blue, 900, 600)
    const third = await addPicture(app, blue, 1700, 1000)
    const ofRed = await addPicture(app, red, 850, 850)
    // The one that was added last is put first.
    await pool.query('UPDATE picture SET place = 0 WHERE id = $1', [third])

    const { pictures } = (await ask('coat-blue', 'en')).colour
    expect(pictures.map(({ path, width, height }) => [path, width, height])).toEqual([
      [`/api/shop/ziwi/pictures/${third}`, 1700, 1000],
      [before[0]!.path, 800, 1000],
      [`/api/shop/ziwi/pictures/${second}`, 900, 600],
    ])
    expect((await ask('coat-red', 'en')).colour.pictures.map(({ path }) => path)).toEqual([
      expect.any(String),
      `/api/shop/ziwi/pictures/${ofRed}`,
    ])
    for (const width of [400, 800, 1200, 1600]) {
      const file = await app.inject(`${pictures[0]!.path}/${width}.webp`)
      expect([file.statusCode, file.headers['content-type']]).toEqual([200, 'image/webp'])
    }
  })

  it('say what staff wrote in the language of the page. Without that, the name of the product and of the colour in it', async () => {
    const own = await addPicture(app, await idOf('coat-red'))
    await write(own, 'en', 'The coat from behind')
    await write(own, 'ar', '')
    const said = async (language: string) => {
      const { colour, inMainLanguage } = await ask('coat-red', language)
      return { text: colour.pictures.at(-1)!.text, inMainLanguage: inMainLanguage.includes('/colour/pictures/2/text') }
    }

    expect(await said('en')).toEqual({ text: 'The coat from behind', inMainLanguage: false })
    expect(await said('ar')).toEqual({ text: 'معطف – أحمر', inMainLanguage: false })
    // Neither name is there in French, so the words are English, and the answer says so.
    expect(await said('fr')).toEqual({ text: 'Coat – Red', inMainLanguage: true })

    await write(own, 'fr', 'Le manteau de dos')
    expect(await said('fr')).toEqual({ text: 'Le manteau de dos', inMainLanguage: false })
  })
})
