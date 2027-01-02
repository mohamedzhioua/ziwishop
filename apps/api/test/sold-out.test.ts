import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Page {
  colour: { variants: { size: string; soldOut: boolean }[]; lowestPrice: object }
}

// What a buyer sees of it is the test S11-sizes of the shop front.
describe('a size without a piece', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = (path: string) => app.inject(`/api/shop/ziwi/products${path}?country=fr&language=en`)
  const page = async () => (await ask('/coat-navy')).json<Page>()
  const soldOut = async () => (await page()).colour.variants.map(({ size, soldOut }) => [size, soldOut])
  async function change(reason: string, code: string, pieces: number) {
    const { rows } = await pool.query<{ id: string }>('SELECT id FROM variant WHERE code = $1', [code])
    const payload = { reason, lines: [{ variantId: rows[0]!.id, pieces }] }
    expect((await app.inject({ method: 'POST', url: '/api/admin/ziwi/stock/changes', payload })).statusCode).toBe(200)
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['S', 'M', 'L'].map((size, at) => ({
      size,
      code: `COAT-${size}`,
      prices: inEachCurrency(5900 + at),
    }))
    const colours = [{ texts: { en: { name: 'Navy' } }, variants }]
    await fillIn(app, plainProduct('Coat', { colours }), 7391)
  })
  afterAll(() => app.close())

  it('is sold out from its last piece on, until new ones come', async () => {
    expect(await soldOut()).toEqual([
      ['S', false],
      ['M', false],
      ['L', false],
    ])

    await change('damaged', 'COAT-M', 7390)
    expect(await soldOut()).toContainEqual(['M', false])
    await change('damaged', 'COAT-M', 1)
    expect(await soldOut()).toEqual([
      ['S', false],
      ['M', true],
      ['L', false],
    ])
    await change('received', 'COAT-M', 1)
    expect(await soldOut()).toContainEqual(['M', false])
  })

  it('no answer to the shop says how many pieces there are', async () => {
    for (const path of ['', '/coat-navy']) {
      const answer = await ask(path)
      expect(answer.statusCode).toBe(200)
      expect(answer.body).toContain('Coat')
      expect(answer.body).not.toMatch(/7391|pieces|stock/i)
    }
  })

  it('stays in the shop with its price, also when all of them are sold out; one that is no longer sold is not there', async () => {
    for (const { size } of (await page()).colour.variants) {
      await pool.query(
        `UPDATE stock SET pieces = 0 WHERE variant_id = (SELECT id FROM variant WHERE code = 'COAT-${size}')`,
      )
    }
    expect((await page()).colour).toMatchObject({
      lowestPrice: { amount: 5900, currency: 'EUR' },
      variants: [
        { size: 'S', price: { amount: 5900 }, soldOut: true },
        { size: 'M', price: { amount: 5901 }, soldOut: true },
        { size: 'L', price: { amount: 5902 }, soldOut: true },
      ],
    })
    expect((await ask('')).json()).toMatchObject({ total: 1, products: [{ colours: [{ address: 'coat-navy' }] }] })

    await pool.query(`UPDATE variant SET for_sale = false WHERE code = 'COAT-M'`)
    expect(await soldOut()).toEqual([
      ['S', true],
      ['L', true],
    ])
  })
})
