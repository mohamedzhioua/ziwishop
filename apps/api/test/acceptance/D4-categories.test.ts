import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { LANGUAGES } from '../../src/languages.js'
import { CatalogueService } from '../../src/modules/catalogue/catalogue.service.js'
import { plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

interface Category {
  id: string
  address: string
}
interface Listed {
  products: { id: string; texts: { name: string | null }[] }[]
}

// The collections join this test with slice 18 of plan 02.
describe(
  'a product answers under each category and collection it was put in, and under the categories above',
  { tags: ['database'] },
  () => {
    const database = useDatabase()
    let app: NestFastifyApplication

    /** Staff make a category under another one. Without one it stands at the top. */
    const make = async (name: string, above?: Category) => {
      const texts = LANGUAGES.map((language) => ({ language, name: language === 'en' ? name : null }))
      const payload = { parentId: above?.id ?? null, texts }
      return (await app.inject({ method: 'POST', url: '/api/admin/categories', payload })).json<Category>()
    }
    /** Staff open a product, choose its categories and save it. */
    const put = async (name: string, categories: Category[]) => {
      const { products } = (await app.inject('/api/admin/products')).json<Listed>()
      const { id } = products.find(({ texts }) => texts.some((text) => text.name === name))!
      const url = `/api/admin/products/${id}`
      const opened = (await app.inject(url)).json<object>()
      return app.inject({
        method: 'PUT',
        url,
        payload: { ...opened, categories: categories.map((category) => category.id) },
      })
    }
    /** What the shop lists in a category, the newest first. */
    const listed = async ({ address }: Category) => {
      const list = await app.get(CatalogueService).shopCategory(address, 'fr', 'en', 1, 24, new Date())
      return list!.products.map(({ name }) => name)
    }

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: database.url })
      for (const name of ['Kaftan', 'Shirt', 'Cap']) await fillIn(app, plainProduct(name))
    })
    afterAll(() => app.close())

    it('is once in each category that staff put it in and in each of those above, and in no other', async () => {
      const women = await make('Women')
      const dresses = await make('Dresses', women)
      const summer = await make('Summer dresses', dresses)
      const shirts = await make('Shirts', women)
      const girls = await make('Girls')
      const girlsDresses = await make('Dresses', girls)

      for (const saved of [await put('Kaftan', [summer, dresses, girlsDresses]), await put('Shirt', [shirts])]) {
        expect(saved.statusCode).toBe(200)
      }

      expect(await listed(summer)).toEqual(['Kaftan'])
      expect(await listed(dresses)).toEqual(['Kaftan'])
      expect(await listed(shirts)).toEqual(['Shirt'])
      expect(await listed(women)).toEqual(['Shirt', 'Kaftan'])
      expect(await listed(girlsDresses)).toEqual(['Kaftan'])
      expect(await listed(girls)).toEqual(['Kaftan'])
    })
  },
)
