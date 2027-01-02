import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { firstProduct, fillIn } from '../../src/fill-in.js'
import { startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'

interface Variant {
  size: string
  code: string
  prices: { currency: string; amount: number }[]
}
interface Listed {
  products: { colours: { address: string; variants: Variant[] }[] }[]
}

describe(
  'a product has one variant per colour and size, each with its own code and price',
  { tags: ['database'] },
  () => {
    const database = useDatabase()
    let app: NestFastifyApplication

    beforeAll(async () => {
      app = await startApp({ DATABASE_URL: database.url })
      await fillIn(app, firstProduct)
    })
    afterAll(() => app.close())

    it('two colours in three sizes are six variants', async () => {
      const answer = await app.inject('/api/admin/ziwi/products')
      const { products } = answer.json<Listed>()

      expect(products).toHaveLength(1)
      const { colours } = products[0]!
      expect(colours.map(({ variants }) => variants.map(({ size }) => size))).toEqual([
        ['S', 'M', 'L'],
        ['S', 'M', 'L'],
      ])
      const variants = colours.flatMap((colour) => colour.variants)
      expect(new Set(variants.map(({ code }) => code)).size).toBe(6)
      const amount = expect.any(Number) as number
      for (const { prices } of variants) {
        expect(prices).toEqual(['TND', 'EUR', 'GBP'].map((currency) => ({ currency, amount })))
      }
    })

    it('the shop shows the three variants of the colour that is asked for', async () => {
      const { products } = (await app.inject('/api/admin/ziwi/products')).json<Listed>()
      const { address, variants } = products[0]!.colours[1]!
      const answer = await app.inject(`/api/shop/ziwi/products/${address}?country=fr&language=en`)

      expect(answer.statusCode).toBe(200)
      expect(answer.json<{ colour: unknown }>().colour).toMatchObject({
        address,
        variants: variants.map(({ size, code, prices: [, inEuros] }) => ({ size, code, price: inEuros })),
      })
    })
  },
)
