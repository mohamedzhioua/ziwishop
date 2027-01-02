import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LANGUAGES } from '../../src/languages.js'
import { startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

interface Variant {
  id: string
  code: string
  prices: { currency: string; amount: number | null }[]
}
interface Product {
  id: string
  version: number
  colours: { variants: Variant[] }[]
}

const named = (name: string) => LANGUAGES.map((language) => ({ language, name: language === 'en' ? name : null }))
const described = (name: string) => named(name).map((text) => ({ ...text, description: null }))

/** 199 dinars, 59.90 euros and 52 pounds, in the smallest coin of each: a dinar has 1,000 of them. */
const usual = [
  { currency: 'TND', amount: 199_000 },
  { currency: 'EUR', amount: 5990 },
  { currency: 'GBP', amount: 5200 },
]
/** One coin more for each size, so that no two sizes cost the same. */
const pricesOf = (place: number) => usual.map(({ currency, amount }) => ({ currency, amount: amount + place }))

describe(
  'two variants of one shop cannot share a code, and the refusal names the field',
  { tags: ['database'] },
  () => {
    const database = useDatabase()
    let app: NestFastifyApplication
    let sizes: { id: string }[]

    const add = async (name: string) => {
      const payload = { texts: described(name) }
      return (await app.inject({ method: 'POST', url: '/api/admin/ziwi/products', payload })).json<Product>()
    }
    const read = async (id: string) => (await app.inject(`/api/admin/ziwi/products/${id}`)).json<Product>()
    const send = (id: string, payload: object) =>
      app.inject({ method: 'PUT', url: `/api/admin/ziwi/products/${id}`, payload })
    /** Gives a product these colours, each in the first sizes of the list, which get these codes. */
    const save = ({ id, version }: Product, colours: Record<string, string[]>) =>
      send(id, {
        version,
        texts: described('Coat'),
        colours: Object.entries(colours).map(([name, codes]) => ({
          texts: named(name),
          variants: codes.map((code, at) => ({ sizeId: sizes[at]!.id, code, prices: pricesOf(at) })),
        })),
      })

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: database.url })
      const payload = { sizes: ['S', 'M', 'L', 'XL', 'XXL'].map((name) => ({ name })) }
      sizes = (await app.inject({ method: 'PUT', url: '/api/admin/ziwi/sizes', payload })).json<{
        sizes: typeof sizes
      }>().sizes
    })
    afterAll(() => app.close())

    it('each colour has its sizes, and each of them its own code and a price in each currency', async () => {
      const answer = await save(await add('Coat'), { Navy: ['COAT-NAVY-S', 'COAT-NAVY-M'], Sand: ['COAT-S', 'COAT-M'] })

      expect(answer.statusCode).toBe(200)
      expect(answer.json<Product>().colours.map(({ variants }) => variants)).toMatchObject([
        [
          { code: 'COAT-NAVY-S', prices: pricesOf(0) },
          { code: 'COAT-NAVY-M', prices: pricesOf(1) },
        ],
        [
          { code: 'COAT-S', prices: pricesOf(0) },
          { code: 'COAT-M', prices: pricesOf(1) },
        ],
      ])
    })

    it('a save that misses the price in pounds of one size is refused at that field, and writes nothing', async () => {
      const answer = await save(await add('Gilet'), { Navy: ['GILET-NAVY-S'], Sand: ['GILET-S', 'GILET-M'] })
      const stored = answer.json<Product>()
      const [navy, sand] = stored.colours
      const [small, medium] = sand!.variants
      const dearer = { ...small!, prices: pricesOf(4) }
      const forgotten = { ...medium!, prices: medium!.prices.with(2, { currency: 'GBP', amount: null }) }
      const refused = await send(stored.id, { ...stored, colours: [navy, { ...sand, variants: [dearer, forgotten] }] })

      expect(refused.statusCode).toBe(400)
      expect(refused.json()).toMatchObject({
        type: '/problems/wrong-value',
        fields: [{ field: '/colours/1/variants/1/prices/2/amount', code: 'missing' }],
      })
      expect(await read(stored.id)).toEqual(stored)
    })

    it('the list shows the three prices of each variant, here of two colours in five sizes', async () => {
      const codes = (colour: string) => sizes.map((_, at) => `${colour}-${at + 1}`)
      await save(await add('Parka'), { Navy: codes('PARKA-NAVY'), Sand: codes('PARKA-SAND') })
      const { products } = (await app.inject('/api/admin/ziwi/products')).json<{ products: Product[] }>()
      const variants = products[0]!.colours.flatMap(({ variants }) => variants)

      expect(variants.map(({ code, prices }) => ({ code, prices }))).toEqual(
        [...codes('PARKA-NAVY'), ...codes('PARKA-SAND')].map((code, at) => ({ code, prices: pricesOf(at % 5) })),
      )
    })

    it('each code that another product has, or that stands twice in one product, is refused at each of its fields', async () => {
      await save(await add('Cape'), { Navy: ['CAPE-S', 'CAPE-L'] })
      const opened = await add('Coat')
      const answer = await save(opened, {
        Red: ['cape-s', 'cape-l'],
        Blue: ['twice', 'BLUE-L'],
        Green: ['GREEN-S', 'TWICE'],
      })

      expect(answer.statusCode).toBe(409)
      expect(answer.json()).toMatchObject({
        type: '/problems/refused',
        fields: [
          { field: '/colours/0/variants/0/code', code: 'taken' },
          { field: '/colours/0/variants/1/code', code: 'taken' },
          { field: '/colours/1/variants/0/code', code: 'taken' },
          { field: '/colours/2/variants/1/code', code: 'taken' },
        ],
      })
      expect(await read(opened.id)).toEqual(opened)
    })
  },
)
