import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, priceList, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

describe('the products of the admin', { tags: ['database'] }, () => {
  const database = useDatabase()
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: database.url })
    await fillIn(app, {
      texts: { en: { name: 'Coat', description: 'Warm.' }, fr: { name: 'Manteau' } },
      colours: [
        {
          texts: { en: { name: 'Navy' } },
          variants: [{ size: 'M', code: 'COAT-NAVY-M', prices: inEachCurrency(19900) }],
        },
      ],
    })
  })
  afterAll(() => app.close())

  it('come with their texts in all three languages, and an empty place where one is missing', async () => {
    const answer = await app.inject('/api/admin/ziwi/products')

    expect(answer.statusCode).toBe(200)
    expect(answer.json()).toEqual({
      page: 1,
      size: 24,
      total: 1,
      products: [
        {
          id: expect.any(String) as string,
          state: 'in-shop',
          texts: [
            { language: 'ar', name: null, description: null },
            { language: 'fr', name: 'Manteau', description: null },
            { language: 'en', name: 'Coat', description: 'Warm.' },
          ],
          colours: [
            {
              address: 'coat-navy',
              missing: [],
              texts: [
                { language: 'ar', name: null },
                { language: 'fr', name: null },
                { language: 'en', name: 'Navy' },
              ],
              variants: [
                {
                  id: expect.any(String) as string,
                  size: 'M',
                  code: 'COAT-NAVY-M',
                  prices: priceList(19900),
                  forSale: true,
                },
              ],
            },
          ],
        },
      ],
      mainLanguage: 'en',
    })
  })

  it('names a wrong page', async () => {
    const answer = await app.inject('/api/admin/ziwi/products?page=none')

    expect(answer.statusCode).toBe(400)
    expect(answer.json()).toMatchObject({ fields: [{ field: 'page', code: 'not-a-whole-number' }] })
  })
})
