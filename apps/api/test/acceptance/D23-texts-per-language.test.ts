import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { LANGUAGES, type Language } from '../../src/languages.js'
import { inEachCurrency, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

interface Listed {
  products: { id: string; colours: { address: string; texts: unknown }[] }[]
}
interface Product {
  texts: { language: Language; name: string | null; description: string | null }[]
}
interface Sizes {
  sizes: { id: string; name: string; texts: { language: Language; name: string | null }[] }[]
}

const product = {
  ar: { name: 'كنزة ميرينو', description: 'حياكة ناعمة.' },
  fr: { name: 'Pull en mérinos', description: 'Une maille fine.' },
  en: { name: 'Merino crew-neck', description: 'A fine knit.' },
}
const navy = { ar: { name: 'كحلي' }, fr: { name: 'Bleu marine' }, en: { name: 'Navy' } }
const sand = { ar: { name: 'رملي' }, fr: { name: 'Sable' }, en: { name: 'Sand' } }

const inAllThree = (texts: Record<Language, object>) => LANGUAGES.map((language) => ({ language, ...texts[language] }))

describe(
  'a product and its colours answer with the texts of the language asked for, and the admin gets all three',
  { tags: ['database'] },
  () => {
    const database = useDatabase()
    let app: NestFastifyApplication
    let listed: Listed['products'][number]

    const inTheShop = async (language: Language) =>
      (
        await app.inject(`/api/shop/ziwi/products/${listed.colours[0]!.address}?language=${language}&country=fr`)
      ).json<unknown>()

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: database.url })
      await fillIn(app, {
        texts: product,
        colours: [
          { texts: navy, variants: [{ size: 'M', code: 'CREW-NAVY-M', prices: inEachCurrency(5900) }] },
          { texts: sand, variants: [{ size: 'M', code: 'CREW-SAND-M', prices: inEachCurrency(5900) }] },
        ],
      })
      listed = (await app.inject('/api/admin/ziwi/products')).json<Listed>().products[0]!
    })
    afterAll(() => app.close())

    it.each(LANGUAGES)('the shop asks for %s and gets the texts of that language alone', async (language) => {
      expect(await inTheShop(language)).toMatchObject({
        ...product[language],
        colour: navy[language],
        otherColours: [sand[language]],
        inMainLanguage: [],
      })
    })

    it('the admin gets the texts of the product and of its colours in all three', async () => {
      const answer = await app.inject(`/api/admin/ziwi/products/${listed.id}`)

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toMatchObject({ texts: inAllThree(product) })
      expect(listed.colours.map(({ texts }) => texts)).toEqual([inAllThree(navy), inAllThree(sand)])
    })

    it('a text that staff write in one language changes in that one alone', async () => {
      const url = `/api/admin/ziwi/products/${listed.id}`
      const opened = (await app.inject(url)).json<Product>()
      const texts = opened.texts.map((text) => (text.language === 'fr' ? { ...text, name: 'Pull col rond' } : text))
      const saved = await app.inject({ method: 'PUT', url, payload: { ...opened, texts } })

      expect(saved.statusCode).toBe(200)
      expect(await inTheShop('fr')).toMatchObject({ ...product.fr, name: 'Pull col rond' })
      expect(await inTheShop('en')).toMatchObject(product.en)
      expect(await inTheShop('ar')).toMatchObject(product.ar)
    })

    it('a size has the name that staff wrote in the language asked for, and its shared name in every other', async () => {
      const url = '/api/admin/ziwi/sizes'
      const { sizes } = (await app.inject(url)).json<Sizes>()
      const names = { ar: 'مقاس واحد', fr: 'Taille unique', en: null }
      const texts = LANGUAGES.map((language) => ({ language, name: names[language] }))
      const payload = { sizes: sizes.map((size) => (size.name === 'M' ? { ...size, texts } : size)) }
      const saved = await app.inject({ method: 'PUT', url, payload })

      expect(saved.statusCode).toBe(200)
      expect(saved.json<Sizes>().sizes.find(({ name }) => name === 'M')).toMatchObject({ texts })
      expect(await inTheShop('fr')).toMatchObject({ colour: { variants: [{ size: 'Taille unique' }] } })
      expect(await inTheShop('ar')).toMatchObject({ colour: { variants: [{ size: 'مقاس واحد' }] } })
      // The shared name holds in every language, so it is no text from another one.
      expect(await inTheShop('en')).toMatchObject({ colour: { variants: [{ size: 'M' }] }, inMainLanguage: [] })

      // The same name stands where the page says what the model wears, and in the size guide.
      const medium = sizes.find(({ name }) => name === 'M')!.id
      const measure = {
        texts: inAllThree({ ar: { name: 'الطول' }, fr: { name: 'Longueur' }, en: { name: 'Length' } }),
        measurements: [{ sizeId: medium, millimetres: 700 }],
      }
      const guide = { texts: inAllThree(navy), measures: [measure] }
      const made = await app.inject({ method: 'POST', url: '/api/admin/ziwi/size-guides', payload: guide })
      const opened = (await app.inject(`/api/admin/ziwi/products/${listed.id}`)).json<{ colours: object[] }>()
      const colours = opened.colours.with(0, { ...opened.colours[0], model: { height: 178, sizeId: medium } })
      const named = await app.inject({
        method: 'PUT',
        url: `/api/admin/ziwi/products/${listed.id}`,
        payload: { ...opened, colours, sizeGuideId: made.json<{ id: string }>().id },
      })
      expect(named.statusCode).toBe(200)
      for (const [language, size] of [
        ['fr', 'Taille unique'],
        ['ar', 'مقاس واحد'],
        ['en', 'M'],
      ] as const) {
        expect(await inTheShop(language)).toMatchObject({
          colour: { model: { height: 178, size } },
          sizeGuide: { sizes: [{ size, millimetres: [700] }] },
        })
      }
    })
  },
)
