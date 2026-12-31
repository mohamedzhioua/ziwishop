import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { buy, BUYER, giveRule } from './support/purchase.js'
import { questionsOf } from './support/questions.js'
import { done, idOfOrder, staff } from './support/staff.js'

const MINUTE = 60_000
const tnd = (amount: number) => ({ amount, currency: 'TND' })
const aMoment = expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/) as string

/** In minutes. The test itself takes a while, longer on a busy computer. */
const about = (minutes: number) => expect.closeTo(minutes, -1) as number

describe('the orders, for staff', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  /** The number and the id of each order by the name that this test gives it. */
  const orders: Record<string, { number: string; id: string }> = {}

  const variantOf = async (code: string) =>
    (await pool.query<{ id: string }>('SELECT id FROM variant WHERE code = $1', [code])).rows[0]!.id
  /** An order that was made so many minutes ago. */
  async function bought(name: string, pieces: [string, number][], ago: number) {
    const { number } = (await buy(app, pieces, { language: 'fr' })).order
    const id = await idOfOrder(pool, number)
    await pool.query('UPDATE "order" SET ordered_at = $2 WHERE id = $1', [id, new Date(Date.now() - ago * MINUTE)])
    orders[name] = { number, id }
  }
  /** The names of the orders of a list. */
  const names = async (query: string) => {
    const known = Object.entries(orders)
    return (await staff(app).list(query)).orders.map(({ id }) => known.find(([, order]) => order.id === id)![0])
  }
  const wrong = async (query: string) => (await staff(app).ask(query)).json<{ fields: object[] }>().fields

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['S', 'M', 'L'].map((size, at) => ({
      size,
      code: `COAT-${size}`,
      prices: inEachCurrency(100 + at),
    }))
    const texts = { en: { name: 'Coat' }, fr: { name: 'Manteau' } }
    const colours = [{ texts: { en: { name: 'Navy' }, fr: { name: 'Marine' } }, variants }]
    await fillIn(app, plainProduct('Coat', { texts, colours }), 50)
    await pool.query(
      `INSERT INTO size_text (size_id, language, name) SELECT id, 'en', 'Large' FROM size WHERE name = 'L'`,
    )
    await giveRule(pool, 'tn', { delivery: 7000, freeFrom: null, returnDays: 14, returnFee: 5000 })
    // Not in the order of time, and each in another state.
    await bought('new', [['COAT-S', 1]], 90)
    await bought(
      'old',
      [
        ['COAT-M', 2],
        ['COAT-S', 1],
      ],
      3000,
    )
    await bought('confirmed', [['COAT-M', 1]], 200)
    await bought('paid', [['COAT-S', 1]], 100)
    await bought('cancelled', [['COAT-S', 4]], 400)
    await staff(app).does('confirm', orders.confirmed!.id)
    await staff(app).does('money-received', orders.paid!.id)
    await staff(app).does('cancel', orders.cancelled!.id)
  }, 60_000)
  afterAll(() => app.close())

  describe('in a list', () => {
    it('stand on their tabs, each with its count: the one that waits longest first where a call is due, elsewhere the newest', async () => {
      const counts = { all: 5, 'to-confirm': 3, 'to-send': 2, cancelled: 1 }
      for (const [tab, expected] of [
        ['all', ['new', 'paid', 'confirmed', 'cancelled', 'old']],
        ['to-confirm', ['old', 'paid', 'new']],
        ['to-send', ['paid', 'confirmed']],
        ['cancelled', ['cancelled']],
      ] as const) {
        expect(await names(`?tab=${tab}`), tab).toEqual(expected)
        expect(await staff(app).list(`?tab=${tab}`)).toMatchObject({
          page: 1,
          size: 24,
          total: expected.length,
          counts,
        })
      }
      // Without a tab it is all of them.
      expect(await names('')).toHaveLength(5)
    })

    it('say what a row needs, how long each has waited for its call, and of the buyer the name alone', async () => {
      const answer = await staff(app).ask('?tab=to-confirm&size=1')
      expect(answer.headers['cache-control']).toBe('no-store')
      const { id, number } = orders.old!
      expect(answer.json<{ orders: object[] }>().orders).toEqual([
        {
          id,
          number,
          orderedAt: aMoment,
          country: 'tn',
          tabs: ['to-confirm'],
          waits: about(3000),
          paymentState: 'waiting',
          deliveryState: 'not-sent',
          name: BUYER.name,
          acts: ['confirm', 'cancel', 'money-received'],
          pieces: 3,
          piecesOfVariant: null,
          total: tnd(2 * 3030 + 3000 + 7000),
        },
      ])
      const { body } = await staff(app).ask('?size=100')
      for (const [field, typed] of Object.entries(BUYER)) if (field !== 'name') expect(body).not.toContain(typed)
      expect((await staff(app).list('?tab=to-send')).orders.map(({ waits }) => waits)).toEqual([about(100), null])
      expect((await staff(app).list('?tab=cancelled')).orders).toMatchObject([{ waits: null, tabs: ['cancelled'] }])
    })

    it('are cut into pages', async () => {
      expect(await names('?page=2&size=2')).toEqual(['confirmed', 'cancelled'])
      expect(await names('?page=3&size=2')).toEqual(['old'])
      expect(await staff(app).list('?page=4&size=2')).toMatchObject({ page: 4, total: 5, orders: [] })
      expect(await staff(app).list(`?page=${Number.MAX_SAFE_INTEGER}`)).toMatchObject({ total: 5, orders: [] })
    })

    it('are found by a variant whose pieces they hold: a refused count leads to these. One that is cancelled holds none', async () => {
      const [small, large] = [await variantOf('COAT-S'), await variantOf('COAT-L')]
      expect(await names(`?variant=${small}`)).toEqual(['new', 'paid', 'old'])
      expect(await names(`?variant=${small}&tab=to-confirm`)).toEqual(['old', 'paid', 'new'])
      expect(await names(`?variant=${await variantOf('COAT-M')}`)).toEqual(['confirmed', 'old'])
      expect((await staff(app).list(`?variant=${small}&tab=cancelled`)).counts).toEqual({
        all: 3,
        'to-confirm': 3,
        'to-send': 1,
        cancelled: 0,
      })
      // The list says which one it is, as the lines of an order do, and how many pieces of it each order holds.
      const named = { name: 'Coat', colour: 'Navy' }
      const list = await staff(app).list(`?variant=${(await variantOf('COAT-M')).toUpperCase()}`)
      expect(list.variant).toEqual({ ...named, size: 'M', code: 'COAT-M' })
      expect(list.orders).toMatchObject([
        { pieces: 1, piecesOfVariant: 1 },
        { pieces: 3, piecesOfVariant: 2 },
      ])
      expect(await staff(app).list(`?variant=${large}`)).toMatchObject({
        total: 0,
        variant: { ...named, size: 'Large', code: 'COAT-L' },
      })
      expect(await staff(app).list(`?variant=${randomUUID()}`)).toMatchObject({ total: 0, variant: null })
      expect((await staff(app).list()).variant).toBeNull()
      // They are those that the promises name.
      const { rows } = await pool.query<{ id: string }>(
        'SELECT holder AS id FROM promised_pieces WHERE variant_id = $1',
        [small],
      )
      expect(new Set((await staff(app).list(`?variant=${small}`)).orders.map(({ id }) => id))).toEqual(
        new Set(rows.map(({ id }) => id)),
      )
    })

    it('are found by the number, however somebody types it', async () => {
      const { number } = orders.cancelled!
      const signs = number.replace('-', '').toLowerCase()
      // The last one was copied beside an Arabic text, with signs that nobody sees.
      for (const typed of [
        number,
        signs,
        ` ${signs.slice(0, 4)} ${signs.slice(4)} `,
        number.replace('-', '–'),
        `\u2066${number}\u2069`,
      ]) {
        expect(await names(`?number=${encodeURIComponent(typed)}`), typed).toEqual(['cancelled'])
      }
      expect(await names(`?tab=to-send&number=${number}`)).toEqual([])
      for (const typed of ['0000-0000', signs.slice(0, 7), `${signs}2`, '%', "' OR true --"]) {
        expect(await names(`?number=${encodeURIComponent(typed)}`), typed).toEqual([])
      }
    })

    it('cost the database three questions, however many there are, and two more to name a variant', async () => {
      const list = (query: string) => questionsOf(() => staff(app).list(query))
      // The first one also opens a connection.
      await list('')
      expect([await list('?size=1'), await list('?size=5')]).toEqual([3, 3])
      const variant = `&variant=${await variantOf('COAT-S')}`
      expect([await list(`?size=1${variant}`), await list(`?size=5${variant}`)]).toEqual([5, 5])
    })

    it('are refused a wrong question, at each parameter', async () => {
      expect(await wrong('?tab=open&page=0&size=101&variant=COAT-S')).toEqual([
        { field: 'tab', code: 'unknown' },
        { field: 'page', code: 'too-small' },
        { field: 'size', code: 'too-large' },
        { field: 'variant', code: 'not-valid' },
      ])
      expect(await wrong(`?number=${'x'.repeat(101)}`)).toEqual([{ field: 'number', code: 'too-long' }])
      expect(await wrong('?number=%00')).toEqual([{ field: 'number', code: 'not-valid' }])
    })
  })

  describe('one by itself', () => {
    it('says what was bought with the names for staff, what it costs, who bought it, how it stands and what happened', async () => {
      const { id, number } = orders.old!
      const answer = await staff(app).ask(`/${id}`)
      expect(answer.headers['cache-control']).toBe('no-store')
      expect(answer.json()).toEqual({
        id,
        number,
        orderedAt: aMoment,
        country: 'tn',
        tabs: ['to-confirm'],
        waits: about(3000),
        paymentState: 'waiting',
        deliveryState: 'not-sent',
        language: 'fr',
        confirmedAt: null,
        cancelledAt: null,
        cancelReason: null,
        lines: [
          { name: 'Coat', colour: 'Navy', size: 'M', pieces: 2, price: tnd(3030) },
          { name: 'Coat', colour: 'Navy', size: 'S', pieces: 1, price: tnd(3000) },
        ],
        costs: { pieces: tnd(9060), delivery: tnd(7000), total: tnd(16060) },
        returnRule: { days: 14, fee: tnd(5000) },
        address: BUYER,
        history: [{ event: 'ordered', moment: aMoment }],
        acts: ['confirm', 'cancel', 'money-received'],
        next: 'confirm',
      })
      expect(await staff(app).one(orders.cancelled!.id)).toMatchObject({
        cancelledAt: aMoment,
        cancelReason: 'buyer-asked',
        history: [{ event: 'cancelled' }, { event: 'ordered' }],
        acts: [],
        next: null,
      })
    })

    it('stays as it was when the product or what the country asks changes', async () => {
      const before = await staff(app).one(orders.paid!.id)
      await pool.query(`UPDATE product_text SET name = 'Parka'`)
      await giveRule(pool, 'tn', { delivery: 9000, returnDays: 60 })
      expect(await staff(app).one(orders.paid!.id)).toEqual({ ...before, waits: about(100) })
    })

    it('that is older than addresses and rules: it has no buyer, and nobody was told anything about a return', async () => {
      await bought('oldest', [['COAT-S', 1]], 9000)
      const { id } = orders.oldest!
      await pool.query('DELETE FROM order_address WHERE order_id = $1', [id])
      await pool.query(
        'UPDATE "order" SET delivery = 0, delivery_tax = 0, return_days = 0, return_fee = 0 WHERE id = $1',
        [id],
      )
      expect(await staff(app).one(id)).toMatchObject({
        address: null,
        returnRule: null,
        costs: { pieces: tnd(3000), delivery: tnd(0), total: tnd(3000) },
      })
      expect((await staff(app).list('?tab=to-confirm')).orders[0]).toMatchObject({ id, name: null, total: tnd(3000) })
      expect(await staff(app).does('cancel', id)).toEqual(done(id))
    })

    it('is not there for an id that no order has', async () => {
      const answer = await staff(app).ask(`/${randomUUID()}`)
      expect(answer.json()).toMatchObject({ type: 'about:blank', status: 404 })
      expect(await wrong('/K7MP-3XQ9')).toEqual([{ field: 'id', code: 'not-valid' }])
    })
  })
})
