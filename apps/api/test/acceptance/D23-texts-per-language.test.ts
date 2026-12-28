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
        await app.inject(`/api/shop/products/${listed.colours[0]!.address}?language=${language}&country=fr`)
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
      listed = (await app.inject('/api/admin/products')).json<Listed>().products[0]!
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
      const answer = await app.inject(`/api/admin/products/${listed.id}`)

      expect(answer.statusCode).toBe(200)
      expect(answer.json()).toMatchObject({ texts: inAllThree(product) })
      expect(listed.colours.map(({ texts }) => texts)).toEqual([inAllThree(navy), inAllThree(sand)])
    })

    it('a text that staff write in one language changes in that one alone', async () => {
      const url = `/api/admin/products/${listed.id}`
      const opened = (await app.inject(url)).json<Product>()
      const texts = opened.texts.map((text) => (text.language === 'fr' ? { ...text, name: 'Pull col rond' } : text))
      const saved = await app.inject({ method: 'PUT', url, payload: { ...opened, texts } })

      expect(saved.statusCode).toBe(200)
      expect(await inTheShop('fr')).toMatchObject({ ...product.fr, name: 'Pull col rond' })
      expect(await inTheShop('en')).toMatchObject(product.en)
      expect(await inTheShop('ar')).toMatchObject(product.ar)
    })
  },
)
