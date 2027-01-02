import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'
import { atCheckout, buy, giveRule, HERE, payingIn, press, purchaseOf } from './support/purchase.js'

interface Settings {
  country: string
  version: number | null
  rule: object | null
  noCheckout: string[]
}

const HIGHEST = 2 ** 31 - 1
const PRICE = inEachCurrency(5900).TND
const inDinars = (amount: number) => ({ amount, currency: 'TND' })
/** 7.000 dinars for a delivery, nothing from 200.000 on. 30 days for a return, for 5.000 dinars. */
const RULE = { delivery: inDinars(7000), freeFrom: inDinars(200000), returnDays: 30, returnFee: inDinars(5000) }
const refused = (...fields: [field: string, code: string][]) => ({
  type: '/problems/refused',
  status: 409,
  fields: fields.map(([field, code]) => ({ field, code })),
})
const CHANGED = refused(['/version', 'changed'])
const noCheckout = (...why: string[]) => ({ type: '/problems/no-checkout', status: 409, why })

describe('what a country asks for a delivery and a return', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const save = (sent: object, country = 'tn') =>
    app.inject({ method: 'PUT', url: `/api/admin/ziwi/countries/${country}`, payload: sent })
  const all = async () => (await app.inject('/api/admin/ziwi/countries')).json<{ countries: Settings[] }>().countries
  const settingsOf = async (country: string) => (await all()).find((one) => one.country === country)!

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['S', 'M'].map((size) => ({ size, code: `COAT-${size}`, prices: inEachCurrency(5900) }))
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 50)
  })
  // As it is on the first day: nobody has typed anything yet.
  beforeEach(() => pool.query('DELETE FROM country_rule'))
  afterAll(() => app.close())

  describe('is set by staff', () => {
    it('for each country, beside its currency, its tax rate and its ways to pay. At first nobody has said anything', async () => {
      const nothing = { version: null, rule: null }
      expect(await all()).toEqual([
        { country: 'tn', currency: 'TND', taxRate: 19, waysToPay: ['cash'], noCheckout: ['no-delivery'], ...nothing },
        {
          country: 'fr',
          currency: 'EUR',
          taxRate: 20,
          waysToPay: [],
          noCheckout: ['no-delivery', 'no-way-to-pay'],
          ...nothing,
        },
        {
          country: 'gb',
          currency: 'GBP',
          taxRate: 20,
          waysToPay: [],
          noCheckout: ['no-delivery', 'no-way-to-pay'],
          ...nothing,
        },
      ])

      const first = await save({ version: null, ...RULE })
      expect(first.statusCode, first.body).toBe(200)
      expect(first.json()).toEqual({ ...(await settingsOf('tn')), version: 1, rule: RULE, noCheckout: [] })
      expect(await settingsOf('fr')).toMatchObject(nothing)

      const changed = { ...RULE, delivery: inDinars(0), returnDays: 14 }
      expect((await save({ version: 1, ...changed })).json()).toMatchObject({ version: 2, rule: changed })
      expect(await settingsOf('tn')).toMatchObject({ version: 2, rule: changed })
    })

    it('and nobody undoes what another one saved: an old version is refused, and so is a first rule where there is one', async () => {
      await save({ version: null, ...RULE })
      const theirs = { ...RULE, returnDays: 60 }
      await save({ version: 1, ...theirs })

      for (const version of [1, null, 7]) expect((await save({ version, ...RULE })).json()).toMatchObject(CHANGED)
      expect(await settingsOf('tn')).toMatchObject({ version: 2, rule: theirs })
    })

    it.each([
      {
        what: 'the first one',
        version: null,
        statement: `INSERT INTO country_rule (country, currency, delivery, free_from, return_days, return_fee) VALUES ('tn', 'TND', 1, 1, 1, 1)`,
      },
      { what: 'a changed one', version: 1, statement: `SELECT 1 FROM country_rule FOR UPDATE` },
    ])('$what by two at the same moment: one is kept, and the other one is told so', async ({ version, statement }) => {
      if (version !== null) await save({ version: null, ...RULE })
      const send = (returnDays: number) => () => save({ version, ...RULE, returnDays })
      const answers = await savesDuring(pool, statement, [send(14), send(60)], 'ROLLBACK')

      expect(answers.map(({ statusCode }) => statusCode).toSorted()).toEqual([200, 409])
      const kept = answers.find(({ statusCode }) => statusCode === 200)!
      expect(answers.find(({ statusCode }) => statusCode === 409)!.json()).toMatchObject(CHANGED)
      expect(kept.json()).toEqual(await settingsOf('tn'))
    })

    it('in whole coins of its own currency. Each wrong value is named, and nothing is kept', async () => {
      const wrong = {
        version: null,
        delivery: inDinars(-1),
        freeFrom: inDinars(0.5),
        returnDays: 0,
        returnFee: { amount: 5000 },
      }
      expect((await save(wrong)).json()).toMatchObject({
        type: '/problems/wrong-value',
        fields: [
          { field: '/delivery/amount', code: 'too-small' },
          { field: '/freeFrom/amount', code: 'not-a-whole-number' },
          { field: '/returnDays', code: 'too-small' },
          { field: '/returnFee/currency', code: 'missing' },
        ],
      })
      expect((await save({})).json()).toMatchObject({
        fields: ['/version', '/delivery', '/freeFrom', '/returnDays', '/returnFee'].map((field) => ({
          field,
          code: 'missing',
        })),
      })
      expect((await save({ version: null, ...RULE, returnDays: 366 })).json()).toMatchObject({
        fields: [{ field: '/returnDays', code: 'too-large' }],
      })
      const inEuros = { amount: 495, currency: 'EUR' }
      expect((await save({ version: null, ...RULE, delivery: inEuros, returnFee: inEuros })).json()).toMatchObject(
        refused(['/delivery/currency', 'unknown'], ['/returnFee/currency', 'unknown']),
      )
      expect((await save({ version: null, ...RULE }, 'de')).json()).toMatchObject({
        status: 400,
        fields: [{ field: 'country', code: 'unknown' }],
      })
      expect(await settingsOf('tn')).toMatchObject({ version: null, rule: null })
    })
  })

  describe('decides whether one can buy there:', () => {
    it.each([
      { country: 'tn', isSaved: false, why: ['no-delivery'] },
      { country: 'fr', isSaved: true, why: ['no-way-to-pay'] },
      { country: 'gb', isSaved: false, why: ['no-delivery', 'no-way-to-pay'] },
    ] as const)('in $country the bag and the checkout say $why', async ({ country, isSaved, why }) => {
      if (isSaved) await giveRule(pool, country, { delivery: 495, freeFrom: 10_000 })
      const buyer = browser(app)
      await buyer.add('COAT-S', 1, { country })

      const bag = await buyer.read({ country })
      expect(bag).toMatchObject({ pieces: 1, noCheckout: why })
      expect([bag.delivery === null, bag.total === null]).toEqual([!isSaved, !isSaved])
      // Staff are told the same.
      expect((await settingsOf(country)).noCheckout).toEqual(why)
      const answer = await buyer.checkout({ country })
      expect(answer.json()).toMatchObject(noCheckout(...why))
      expect(answer.headers['cache-control']).toBe('no-store')
      // No piece is held, and none of the 15 minutes has begun.
      expect((await pool.query('SELECT 1 FROM promised_pieces')).rowCount).toBe(0)
      expect((await pool.query('SELECT 1 FROM bag WHERE checkout_ends IS NOT NULL')).rowCount).toBe(0)

      // An empty bag says that it is empty, in every country.
      const emptied = (await buyer.set('COAT-S', 0, { country })).json<object>()
      expect(emptied).toMatchObject({ lines: [], delivery: null, total: null, noCheckout: [] })
      expect((await buyer.checkout({ country })).json()).toMatchObject(refused(['/lines', 'missing']))
    })

    it('with both, one can', async () => {
      await giveRule(pool, 'gb')
      const { opened, order } = await payingIn('gb', () => buy(app, [['COAT-S', 1]], { country: 'gb' }))
      expect(opened.bag.noCheckout).toEqual([])
      expect(order.total).toEqual({ amount: 5901, currency: 'GBP' })
    })

    it('without it nothing is bought either, whatever key and mark somebody sends', async () => {
      const buyer = browser(app)
      await buyer.add('COAT-S', 1, HERE)
      const { rows } = await pool.query<{ id: string }>('SELECT id FROM bag ORDER BY id DESC LIMIT 1')
      const orders = async () => (await pool.query('SELECT 1 FROM "order"')).rowCount
      const before = await orders()
      const sent = purchaseOf({ key: rows[0]!.id, seen: 'f'.repeat(64) })
      expect((await press(app, buyer, sent)).json()).toMatchObject(noCheckout('no-delivery'))
      expect((await press(app, buyer, { ...sent, key: randomUUID() })).json()).toMatchObject(
        refused(['/key', 'unknown']),
      )
      expect(await orders()).toBe(before)
    })
  })

  it('counts only what can be bought: a line that is sold out neither pays for the delivery nor reaches its amount', async () => {
    await giveRule(pool, 'tn', { delivery: 7000, freeFrom: 2 * PRICE })
    const buyer = browser(app)
    await buyer.add('COAT-S', 1, HERE)
    await buyer.add('COAT-M', 1, HERE)
    expect(await buyer.read(HERE)).toMatchObject({ delivery: inDinars(0), total: inDinars(2 * PRICE) })

    const setPieces = (code: string, pieces: number) =>
      pool.query(
        'UPDATE stock SET pieces = promised + $2 WHERE variant_id = (SELECT id FROM variant WHERE code = $1)',
        [code, pieces],
      )
    try {
      await setPieces('COAT-M', 0)
      expect(await buyer.read(HERE)).toMatchObject({
        pieces: 1,
        delivery: inDinars(7000),
        total: inDinars(PRICE + 7000),
      })
      await setPieces('COAT-S', 0)
      expect(await buyer.read(HERE)).toMatchObject({ pieces: 0, delivery: null, total: null })
    } finally {
      await setPieces('COAT-M', 50)
      await setPieces('COAT-S', 50)
    }
  })

  it('is copied into each order. An old one keeps the old rule', async () => {
    await save({ version: null, ...RULE })
    const { order, press } = await buy(app, [['COAT-S', 1]])
    expect(order.total).toEqual(inDinars(PRICE + 7000))
    const kept = async (number: string) =>
      (
        await pool.query<object>(
          `SELECT delivery, delivery_tax, return_days, return_fee, cancel_reason, amount::int
           FROM "order" JOIN payment ON order_id = "order".id WHERE number = $1`,
          [number],
        )
      ).rows[0]
    // 7000 * 19 / 119 is 1117.6.
    const old = { delivery: 7000, delivery_tax: 1118, return_days: 30, return_fee: 5000, cancel_reason: null }
    expect(await kept(order.number)).toEqual({ ...old, amount: PRICE + 7000 })

    const now = { delivery: inDinars(9000), freeFrom: inDinars(900000), returnDays: 14, returnFee: inDinars(0) }
    expect((await save({ version: 1, ...now })).statusCode).toBe(200)
    expect(await kept(order.number)).toEqual({ ...old, amount: PRICE + 7000 })
    expect((await press()).json()).toEqual(order)
    const next = await atCheckout(app, [['COAT-S', 1]])
    const { number } = (await next.press()).json<{ number: string }>()
    expect(await kept(number)).toMatchObject({ delivery: 9000, return_days: 14, return_fee: 0, amount: PRICE + 9000 })
  })

  it.each([
    { country: 'tn', currency: 'TND' },
    { country: 'fr', currency: 'EUR' },
    { country: 'gb', currency: 'GBP' },
  ] as const)(
    'can say that the delivery is never free: in $currency it costs also with the largest sum',
    async (one) => {
      const { country, currency } = one
      // Ten pieces at the highest price: far more than an amount in this rule can be.
      const code = `DEAR-${currency}`
      const prices = { TND: HIGHEST, EUR: HIGHEST, GBP: HIGHEST }
      const colours = [{ texts: { en: { name: 'Navy' } }, variants: [{ size: 'M', code, prices }] }]
      await fillIn(app, plainProduct(`Dear ${currency}`, { colours }), 50)
      const [delivery, returnFee] = [7000, 0].map((amount) => ({ amount, currency }))
      const rule = { delivery, freeFrom: null, returnDays: 30, returnFee }
      expect((await save({ version: null, ...rule }, country)).json()).toMatchObject({ version: 1, rule })
      expect(await settingsOf(country)).toMatchObject({ version: 1, rule })

      const { opened, order } = await payingIn(country, () => buy(app, [[code, 10]], { country }))
      expect(opened.bag).toMatchObject({ subtotal: { amount: 10 * HIGHEST, currency }, delivery })
      expect(order.total).toEqual({ amount: 10 * HIGHEST + 7000, currency })

      // 0 is the other end: every delivery is free. And an amount can come back.
      const always = { ...rule, freeFrom: { amount: 0, currency } }
      expect((await save({ version: 1, ...always }, country)).json()).toMatchObject({ version: 2, rule: always })
      const buyer = browser(app)
      await buyer.add(code, 1, { country })
      expect(await buyer.read({ country })).toMatchObject({ delivery: { amount: 0, currency } })
      // Left out, it was forgotten.
      const forgotten = { ...rule, freeFrom: undefined }
      expect((await save({ version: 2, ...forgotten }, country)).json()).toMatchObject({
        type: '/problems/wrong-value',
        fields: [{ field: '/freeFrom', code: 'missing' }],
      })
    },
  )
})
