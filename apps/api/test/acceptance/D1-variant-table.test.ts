import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LANGUAGES } from '../../src/languages.js'
import { startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

interface Product {
  id: string
  version: number
  colours: { variants: { code: string; price: unknown }[] }[]
}

const named = (name: string) => LANGUAGES.map((language) => ({ language, name: language === 'en' ? name : null }))
const described = (name: string) => named(name).map((text) => ({ ...text, description: null }))

describe(
  'two variants of one shop cannot share a code, and the refusal names the field',
  { tags: ['database'] },
  () => {
    const database = useDatabase()
    let app: NestFastifyApplication
    let sizes: { id: string }[]

    const add = async (name: string) => {
      const payload = { texts: described(name) }
      return (await app.inject({ method: 'POST', url: '/api/admin/products', payload })).json<Product>()
    }
    const read = async (id: string) => (await app.inject(`/api/admin/products/${id}`)).json<Product>()
    /** Gives a product these colours, each with a small and a large size that have these codes. */
    const save = ({ id, version }: Product, colours: Record<string, [string, string]>) =>
      app.inject({
        method: 'PUT',
        url: `/api/admin/products/${id}`,
        payload: {
          version,
          texts: described('Coat'),
          colours: Object.entries(colours).map(([name, codes]) => ({
            texts: named(name),
            variants: codes.map((code, at) => ({
              sizeId: sizes[at]!.id,
              code,
              price: { amount: 5990 + at, currency: 'EUR' },
            })),
          })),
        },
      })

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: database.url })
      const payload = { sizes: [{ name: 'S' }, { name: 'L' }] }
      sizes = (await app.inject({ method: 'PUT', url: '/api/admin/sizes', payload })).json<{ sizes: typeof sizes }>()
        .sizes
    })
    afterAll(() => app.close())

    it('each colour has its sizes, and each of them its own code and price', async () => {
      const answer = await save(await add('Coat'), { Navy: ['COAT-NAVY-S', 'COAT-NAVY-L'], Sand: ['COAT-S', 'COAT-L'] })

      expect(answer.statusCode).toBe(200)
      expect(answer.json<Product>().colours.map(({ variants }) => variants)).toMatchObject([
        [
          { code: 'COAT-NAVY-S', price: { amount: 5990, currency: 'EUR' } },
          { code: 'COAT-NAVY-L', price: { amount: 5991, currency: 'EUR' } },
        ],
        [
          { code: 'COAT-S', price: { amount: 5990, currency: 'EUR' } },
          { code: 'COAT-L', price: { amount: 5991, currency: 'EUR' } },
        ],
      ])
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
