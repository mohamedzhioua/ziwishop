import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

describe('a price is a whole number and a currency, for two and for three decimals', { tags: ['database'] }, () => {
  describe.each([
    { country: 'fr', currency: 'EUR', amount: 1999, what: 'two decimals: 19.99' },
    { country: 'gb', currency: 'GBP', amount: 1999, what: 'two decimals: 19.99' },
    { country: 'tn', currency: 'TND', amount: 19990, what: 'three decimals: 19.990' },
  ])('in $currency', ({ country, currency, amount, what }) => {
    const database = useDatabase()
    let app: NestFastifyApplication

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: database.url, CURRENCY: currency })
      const prices = { ...inEachCurrency(5900), [currency]: amount }
      const colour = { texts: { en: { name: 'Navy' } }, variants: [{ size: 'M', code: 'COAT-NAVY-M', prices }] }
      await fillIn(app, plainProduct('Coat', { colours: [colour] }))
    })
    afterAll(() => app.close())

    it(`with ${what}, in the shop and in the admin`, async () => {
      const price = { amount, currency }
      const shop = await app.inject(`/api/shop/products/coat-navy?country=${country}&language=fr`)
      const admin = await app.inject('/api/admin/products')

      expect(shop.json()).toMatchObject({ colour: { lowestPrice: price, variants: [{ price }] } })
      const prices = expect.arrayContaining([price]) as object[]
      expect(admin.json()).toMatchObject({ products: [{ colours: [{ variants: [{ prices }] }] }] })
    })
  })
})
