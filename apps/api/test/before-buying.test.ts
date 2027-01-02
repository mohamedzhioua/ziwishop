import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Country } from '../src/countries.js'
import { fillIn } from '../src/fill-in.js'
import type { ShopProduct, ShopProductList } from '../src/modules/catalogue/answers.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { buy, giveRule } from './support/purchase.js'
import { questionsOf } from './support/questions.js'

const tnd = (amount: number) => ({ amount, currency: 'TND' })
const eur = (amount: number) => ({ amount, currency: 'EUR' })

// What the page makes of it are the tests S16, S19 and S22-price-and-stock of the shop front.
describe('what a buyer wants to know first', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const ask = async <Answer>(path: string, country: Country) => {
    const answer = await app.inject(`/api/shop/ziwi/products${path}?country=${country}&language=en`)
    expect(answer.statusCode, answer.body).toBe(200)
    return answer.json<Answer>()
  }
  const page = (country: Country = 'tn') => ask<ShopProduct>('/coat-navy', country)
  const card = async (country: Country = 'tn') => (await ask<ShopProductList>('', country)).products[0]!
  /** So many pieces of a size lie there, and this is its low level. */
  const lies = (size: string, pieces: number, lowLevel = 2) =>
    pool.query(
      'UPDATE stock SET pieces = $2, low_level = $3 WHERE variant_id = (SELECT id FROM variant WHERE code = $1)',
      [`COAT-${size}`, pieces, lowLevel],
    )

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = [
      { size: 'S', code: 'COAT-S', prices: inEachCurrency(5900) },
      { size: 'M', code: 'COAT-M', prices: inEachCurrency(6400) },
      { size: 'L', code: 'COAT-L', prices: inEachCurrency(6900) },
    ]
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 50)
  })
  beforeEach(async () => {
    await pool.query('DELETE FROM promised_pieces')
    await pool.query('UPDATE stock SET pieces = 50, promised = 0, low_level = 2')
  })
  afterAll(() => app.close())

  describe('the delivery and a return', () => {
    it('stand on the page of a product, as staff typed them for its country', async () => {
      await giveRule(pool, 'tn', { delivery: 7000, freeFrom: 150_000, returnDays: 14, returnFee: 5000 })
      await giveRule(pool, 'fr', { delivery: 495, freeFrom: null, returnDays: 30, returnFee: 0 })
      expect(await page('tn')).toMatchObject({
        delivery: { cost: tnd(7000), freeFrom: tnd(150_000) },
        returnRule: { days: 14, fee: tnd(5000) },
        noCheckout: [],
      })
      expect(await page('fr')).toMatchObject({
        delivery: { cost: eur(495), freeFrom: null },
        returnRule: { days: 30, fee: eur(0) },
        noCheckout: ['no-way-to-pay'],
      })
    })

    it('are missing while nobody has said them. The page is there all the same, and says that nobody can buy yet', async () => {
      const answer = await page('gb')
      expect(answer).toMatchObject({
        delivery: null,
        returnRule: null,
        noCheckout: ['no-delivery', 'no-way-to-pay'],
      })
      expect(answer.colour.variants).toHaveLength(3)
    })

    it.each([
      { what: 'staff made every one free', rule: { delivery: 7000, freeFrom: 0 } },
      { what: 'it costs nothing', rule: { delivery: 0, freeFrom: 150_000 } },
    ])('name no amount to reach when every delivery is free: $what', async ({ rule }) => {
      await giveRule(pool, 'tn', rule)
      expect((await page()).delivery).toEqual({ cost: tnd(0), freeFrom: null })
      // The bag says the same.
      const buyer = browser(app, '', 'tn')
      await buyer.add('COAT-S')
      expect((await buyer.read()).delivery).toEqual(tnd(0))
    })

    it('are those of the bag: what the page says is what a buyer pays, below the amount and from it on', async () => {
      await giveRule(pool, 'tn', { delivery: 7000, freeFrom: 2 * 5900 * 30 })
      const { delivery } = await page()
      const buyer = browser(app, '', 'tn')
      await buyer.add('COAT-S')
      expect(await buyer.read()).toMatchObject({ delivery: delivery!.cost })
      await buyer.add('COAT-S')
      expect(await buyer.read()).toMatchObject({ subtotal: delivery!.freeFrom, delivery: tnd(0) })
    })
  })

  describe('few left', () => {
    const few = async () => (await page()).colour.variants.map(({ fewLeft }) => fewLeft)

    it('is said below the low level of a size, and neither at it nor without a free piece', async () => {
      expect(await few()).toEqual([false, false, false])
      await lies('S', 5, 6)
      await lies('M', 6, 6)
      await lies('L', 0, 6)
      const { variants } = (await page()).colour
      expect(variants.map(({ fewLeft, soldOut }) => ({ fewLeft, soldOut }))).toEqual([
        { fewLeft: true, soldOut: false },
        { fewLeft: false, soldOut: false },
        { fewLeft: false, soldOut: true },
      ])
      // A low level of 0 means: never.
      await lies('S', 1, 0)
      expect(await few()).toEqual([false, false, false])
    })

    it('counts the free pieces: those that are promised to somebody are not there for others', async () => {
      await giveRule(pool, 'tn')
      await lies('S', 4, 3)
      expect(await few()).toEqual([false, false, false])
      await buy(app, [['COAT-S', 2]])
      expect(await few()).toEqual([true, false, false])
      await buy(app, [['COAT-S', 2]])
      expect((await page()).colour.variants[0]).toMatchObject({ fewLeft: false, soldOut: true })
    })

    it('says neither how many there are nor what the low level is', async () => {
      await lies('S', 7391, 7392)
      const { colour } = await page()
      expect(colour.variants[0]).toEqual({
        size: 'S',
        code: 'COAT-S',
        price: tnd(5900 * 30),
        soldOut: false,
        fewLeft: true,
      })
      expect(JSON.stringify(colour)).not.toMatch(/739\d|pieces|level/i)
    })
  })

  describe('"from"', () => {
    /** The lowest price on the page and on the card, and whether a price stands at each size of the card. */
    const said = async () => {
      const [{ colour }, { colours, sizes }] = [await page('fr'), await card('fr')]
      const { lowestPrice, samePrice } = colours[0]!
      expect(colour).toMatchObject({ lowestPrice, samePrice })
      return { from: lowestPrice.amount, samePrice, sizes: sizes.map(({ price }) => price?.amount ?? null) }
    }

    it('is the lowest price among the sizes that can be bought, on the page and on the card', async () => {
      expect(await said()).toEqual({ from: 5900, samePrice: false, sizes: [null, 6400, 6900] })
      await lies('S', 0)
      expect(await said()).toEqual({ from: 6400, samePrice: false, sizes: [5900, null, 6900] })
      // The sizes still differ, so each says its own price, also when only one is left.
      await lies('M', 0)
      expect(await said()).toEqual({ from: 6900, samePrice: false, sizes: [5900, 6400, null] })
    })

    it('is the lowest of all when none can be bought', async () => {
      for (const size of ['S', 'M', 'L']) await lies(size, 0)
      expect(await said()).toEqual({ from: 5900, samePrice: false, sizes: [null, 6400, 6900] })
    })
  })

  it('costs the database one question more, that for the rule of the country', async () => {
    const ofPage = () => questionsOf(() => page())
    // The first one also opens a connection.
    await ofPage()
    expect(await ofPage()).toBe(7)
  })
})
