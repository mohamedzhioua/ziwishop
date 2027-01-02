import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'

interface Found {
  newProducts: number
  newVariants: number
  changedProducts: number
  changedPrices: number
  wrong: object[]
  seen: string
}

/** What a file with products says of its prices before anything is saved. What else it says: acceptance/D3-import-export.test.ts. */
describe('how many prices a file changes', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const post = async (path: string, payload: string) => {
    const headers = { 'content-type': 'text/csv' }
    const answer = await app.inject({ method: 'POST', url: `/api/admin/ziwi/products/${path}`, headers, payload })
    expect(answer.statusCode, answer.body).toBe(200)
    return answer.json<Found>()
  }
  const written = async () => Number((await pool.query<{ count: string }>('SELECT count(*) FROM price')).rows[0]!.count)
  /** The first press, then the second. The number is the same at both, and so many prices are written. */
  const bringIn = async (file: string, ofNewSizes = 0) => {
    const before = await written()
    const looked = await post('file/look', file)
    expect(looked.wrong).toEqual([])
    expect(await written()).toBe(before)
    expect(await post(`file?seen=${looked.seen}`, file)).toEqual(looked)
    expect(await written()).toBe(before + looked.changedPrices + ofNewSizes)
    return looked
  }
  const download = async () => (await app.inject('/api/admin/ziwi/products/file?language=en')).body

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  /** COAT-NAVY-S and COAT-NAVY-M at 1770.000 TND, 59.00 EUR and 59.01 GBP, and SHIRT-NAVY-M at the same. */
  beforeEach(async () => {
    await pool.query('TRUNCATE product, category, size CASCADE')
    const variants = ['S', 'M'].map((size) => ({ size, code: `COAT-NAVY-${size}`, prices: inEachCurrency(5900) }))
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }))
    await fillIn(app, plainProduct('Shirt'))
  })
  afterAll(() => app.close())

  it('counts each size once for each currency in which it gets another price', async () => {
    const file =
      'code,name:fr,price_TND,price_EUR,price_GBP\r\n' +
      'COAT-NAVY-S,Manteau,180.000,59.00,60\r\n' +
      'COAT-NAVY-M,Manteau,177.000,65.00,59.01\r\n' +
      // Another name is no other price.
      'SHIRT-NAVY-M,Chemise,177.000,59.00,59.01\r\n'
    expect(await bringIn(file)).toMatchObject({ changedProducts: 2, changedPrices: 3 })
    // What is there already is no change.
    expect(await bringIn(file)).toMatchObject({ changedProducts: 0, changedPrices: 0 })
  })

  it('shows it when an old file would put the old prices back', async () => {
    const old = await download()
    await bringIn('code,price_EUR,price_GBP\r\nCOAT-NAVY-S,69.00,70.00\r\nSHIRT-NAVY-M,49.00,59.01\r\n')
    expect(await bringIn(old)).toMatchObject({ changedProducts: 2, changedPrices: 3 })
  })

  it('counts the first price in a currency, but no price of a new size or a new product', async () => {
    await pool.query(`DELETE FROM price WHERE currency = 'GBP'
      AND variant_id = (SELECT id FROM variant WHERE code = 'SHIRT-NAVY-M')`)
    expect(await bringIn('code,price_GBP\r\nSHIRT-NAVY-M,52.00\r\n')).toMatchObject({ changedPrices: 1 })

    const colour = (await download()).split('\r\n').find((row) => row.includes('COAT-NAVY-S'))!
    const [, product, navy] = /([0-9a-f-]{36}),([0-9a-f-]{36})/.exec(colour)!
    const prices = 'price_TND,price_EUR,price_GBP'
    const file =
      `code,product,colour,size,name:en,colour_name:en,${prices}\r\n` +
      `COAT-NAVY-L,${product},${navy},L,Coat,Navy,200.000,60.00,55.00\r\n` +
      `COAT-NAVY-M,${product},${navy},M,Coat,Navy,177.000,58.00,59.01\r\n` +
      'SCARF-RED-M,scarf,red,M,Scarf,Red,90.000,30.00,25.00\r\n'
    const found = { newProducts: 1, newVariants: 2, changedProducts: 1, changedPrices: 1 }
    expect(await bringIn(file, 6)).toMatchObject(found)
  })
})
