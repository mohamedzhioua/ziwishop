import { randomUUID } from 'node:crypto'
import { ConsoleLogger } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Country } from '../src/countries.js'
import { fillIn } from '../src/fill-in.js'
import type { Order } from '../src/modules/order/answers.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { browser, type Asked } from './support/browser.js'
import { useDatabase } from './support/database.js'
import { savesDuring } from './support/meeting.js'
import { atCheckout, buy, BUYER, giveRule, HERE, payingIn, press, purchaseOf } from './support/purchase.js'

const HOUR = 60 * 60_000
/** A key and a mark that nobody has: what is not well formed is refused before anybody asks for them. */
const INVENTED = { key: randomUUID(), seen: 'f'.repeat(64) }
/** Where the parcel of `BUYER` goes, as the table keeps it. */
const KEPT = {
  email: BUYER.email,
  name: BUYER.name,
  phone: BUYER.phone,
  address_line1: BUYER.addressLine1,
  address_line2: BUYER.addressLine2,
  postcode: BUYER.postcode,
  town: BUYER.town,
}
const NOTHING_TYPED = Object.fromEntries(Object.keys(BUYER).map((field) => [field, '']))
const wrongValues = (...fields: [field: string, code: string][]) => ({
  type: '/problems/wrong-value',
  status: 400,
  fields: fields.map(([field, code]) => ({ field, code })),
})
const missing = (...fields: string[]) => wrongValues(...fields.map((field): [string, string] => [field, 'missing']))

describe('a purchase', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  /** Every address that is kept for an order with this number. */
  const addressesOf = async (number: string) =>
    (
      await pool.query<object>(
        `SELECT ${Object.keys(KEPT).join(', ')} FROM order_address JOIN "order" ON "order".id = order_id WHERE number = $1`,
        [number],
      )
    ).rows
  const orders = async () => (await pool.query('SELECT 1 FROM "order"')).rowCount
  const lastOf = ({ cookie }: { cookie: string }, { country }: Asked = HERE) =>
    app.inject({ url: `/api/shop/ziwi/orders/last?country=${country}`, headers: cookie ? { cookie } : {} })
  /** As if this order had been made so many hours ago. */
  const madeAgo = (number: string, hours: number) =>
    pool.query('UPDATE "order" SET ordered_at = $2 WHERE number = $1', [number, new Date(Date.now() - hours * HOUR)])

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = [{ size: 'M', code: 'COAT-M', prices: inEachCurrency(5900) }]
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 500)
  })
  afterAll(() => app.close())

  describe('says who buys, and where to,', () => {
    it('and the order keeps it in a table of its own. The answer to the buyer has none of it', async () => {
      const { order } = await buy(app, [['COAT-M', 1]])
      expect(await addressesOf(order.number)).toEqual([KEPT])
      expect(Object.keys(order).toSorted()).toEqual(['lines', 'number', 'total'])
    })

    it.each([
      ['an Arabic name', { name: 'أمل بن مثال', addressLine1: '١٢ نهج المثال', town: 'تونس' }],
      [
        'an apostrophe and accents',
        { name: "Zoé D'Exemple-O’Neil", addressLine1: "3 bis, rue de l'Exemple", town: 'Saint-Étienne' },
      ],
      ['a number with a plus, spaces and brackets', { phone: '+216 (00) 000 000' }],
      ['an address with a plus in it', { email: 'Amal.Exemple+shop@mail.example.com' }],
      // Nobody sees these signs, and a mail server would refuse the address.
      [
        'a number that a phone copied with its signs of direction',
        { phone: ' \u202a+216 00 000 000 \u202c' },
        { phone: '+216 00 000 000' },
      ],
      [
        'an address copied with signs that nobody sees',
        { email: '\u2068 amal\u200b@example\u00ad.com\u2069' },
        { email: 'amal@example.com' },
      ],
      ['a name with a sign that joins two letters', { name: 'Amal\u200dExemple' }],
    ])('as people really type it: %s', async (_, typed: object, clean: object = typed) => {
      const { buyer, opened } = await atCheckout(app, [['COAT-M', 1]])
      const answer = await press(app, buyer, { ...purchaseOf(opened), ...typed })
      expect(answer.statusCode, answer.body).toBe(200)
      const kept = Object.fromEntries(
        Object.entries(clean).map(([field, value]) => [field.replace('Line', '_line'), value]),
      )
      expect(await addressesOf(answer.json<Order>().number)).toEqual([{ ...KEPT, ...kept }])
    })

    it('without the spaces around it, and an empty line is none', async () => {
      const { buyer, opened } = await atCheckout(app, [['COAT-M', 1]])
      const typed = { ...purchaseOf(opened), name: `  ${BUYER.name}\n`, addressLine2: '  ', postcode: null }
      const answer = await press(app, buyer, typed)
      expect(await addressesOf(answer.json<Order>().number)).toEqual([{ ...KEPT, address_line2: null, postcode: null }])
    })
  })

  describe('is refused before anything is written', () => {
    it.each([
      { country: 'tn', needs: ['/email', '/name', '/phone', '/addressLine1', '/town'] },
      { country: 'fr', needs: ['/email', '/name', '/addressLine1', '/postcode', '/town'] },
      { country: 'gb', needs: ['/email', '/name', '/addressLine1', '/postcode', '/town'] },
    ] as const)(
      'in $country, when nothing was typed: each missing value is named at once',
      async ({ country, needs }) => {
        for (const empty of ['', '   ', null]) {
          const sent = { ...INVENTED, wayToPay: 'cash', ...NOTHING_TYPED, phone: empty, postcode: empty }
          expect((await press(app, { cookie: '' }, sent, { country })).json()).toMatchObject(missing(...needs))
        }
      },
    )

    it('a number and an address of signs that nobody sees are missing', async () => {
      const sent = { ...purchaseOf(INVENTED), email: '\u200b', phone: '\u202a \u202c' }
      expect((await press(app, { cookie: '' }, sent)).json()).toMatchObject(missing('/email', '/phone'))
    })

    it('what is wrong and what is missing are named together', async () => {
      const sent = { ...purchaseOf(INVENTED), email: 'amal.example.com', name: 'a'.repeat(101), phone: '', town: '' }
      expect((await press(app, { cookie: '' }, sent)).json()).toMatchObject(
        wrongValues(['/email', 'not-valid'], ['/name', 'too-long'], ['/phone', 'missing'], ['/town', 'missing']),
      )
    })

    it.each([
      ['/email', 254],
      ['/name', 100],
      ['/phone', 30],
      ['/addressLine1', 100],
      ['/addressLine2', 100],
      ['/postcode', 12],
      ['/town', 100],
    ])('%s has at most %i signs, and no line break or other control sign', async (field, longest) => {
      const send = async (value: string) =>
        (await press(app, { cookie: '' }, { ...purchaseOf(INVENTED), [field.slice(1)]: value })).json<object>()
      const ofLength = (length: number) =>
        field === '/email' ? `${'a'.repeat(length - 12)}@example.com` : 'a'.repeat(length)
      // Well formed: only the key is one that nobody has.
      expect(await send(ofLength(longest))).toMatchObject({ type: '/problems/refused', fields: [{ field: '/key' }] })
      expect(await send(ofLength(longest + 1))).toMatchObject(wrongValues([field, 'too-long']))
      for (const sign of ['\n', '\r', '\t', '\0', '\u001b', '\u007f', '\u0085', '\u2028', '\u2029', '\ud800']) {
        const value = field === '/email' ? `a${sign}b@example.com` : `1${sign}2`
        expect(await send(value), JSON.stringify(sign)).toMatchObject(wrongValues([field, 'not-valid']))
      }
    })
  })

  /** What `work` answers, and what the API writes into its log meanwhile. */
  async function withItsLog<Result>(work: () => Promise<Result>) {
    const written: string[] = []
    const keep = (chunk: unknown) => written.push(String(chunk)) > 0
    const spies = [
      vi.spyOn(process.stdout, 'write').mockImplementation(keep),
      vi.spyOn(process.stderr, 'write').mockImplementation(keep),
    ]
    app.useLogger(new ConsoleLogger())
    try {
      const failed = await work()
      return { failed, log: written.join('') }
    } finally {
      app.useLogger(false)
      for (const spy of spies) spy.mockRestore()
    }
  }

  it('leaves nothing that was typed in the log, also when the database refuses the address', async () => {
    const { buyer, opened, press: again } = await atCheckout(app, [['COAT-M', 1]])
    // PostgreSQL repeats the whole row in its error.
    await pool.query(`ALTER TABLE order_address ADD CONSTRAINT never CHECK (town = 'never') NOT VALID`)
    const before = await orders()
    const { failed, log } = await withItsLog(again).finally(() =>
      pool.query('ALTER TABLE order_address DROP CONSTRAINT never'),
    )
    expect(failed.statusCode).toBe(500)
    expect(log).toContain('never')
    for (const typed of [...Object.values(BUYER), opened.key, buyer.cookie.slice('bag-ziwi='.length)]) {
      expect(log).not.toContain(typed)
      expect(failed.body).not.toContain(typed)
    }
    // Nothing of the order stays, and the same press works once that is repaired.
    expect(await orders()).toBe(before)
    expect((await again()).statusCode).toBe(200)
  })

  it('nor when Prisma cannot read a value, which it repeats in its error', async () => {
    const { press: again } = await buy(app, [['COAT-M', 1]])
    // As if a column of numbers held what somebody typed.
    await pool.query('ALTER TABLE order_line ALTER discount DROP DEFAULT, ALTER discount TYPE text')
    await pool.query('UPDATE order_line SET discount = $1', [BUYER.email])
    const { failed, log } = await withItsLog(again).finally(async () => {
      await pool.query(`UPDATE order_line SET discount = '0'`)
      await pool.query('ALTER TABLE order_line ALTER discount TYPE bigint USING discount::bigint')
      await pool.query('ALTER TABLE order_line ALTER discount SET DEFAULT 0')
    })
    expect(failed.statusCode).toBe(500)
    expect(log).toContain('POST /api/shop/ziwi/orders: RUNTIME.DECODE_FAILED')
    expect(log).toMatch(/at .*order\.repository/)
    expect(log).not.toContain(BUYER.email)
  })

  describe('sent again', () => {
    const already = (number: string) => ({ type: '/problems/already-ordered', status: 409, number })

    it('with the same contact and address it gets the same order', async () => {
      const { buyer, opened, order, press: again } = await buy(app, [['COAT-M', 1]])
      expect((await again()).json()).toEqual(order)
      // Spaces around a value are no other value.
      const spaced = { ...purchaseOf(opened), town: ` ${BUYER.town} ` }
      expect((await press(app, buyer, spaced)).json()).toEqual(order)
    })

    it.each(Object.keys(BUYER))(
      'with another %s it hears that the order is there, and the first one holds',
      async (field) => {
        const { buyer, opened, order } = await buy(app, [['COAT-M', 1]])
        const before = await orders()
        const other = { ...purchaseOf(opened), [field]: field === 'email' ? 'other@example.com' : '11' }
        const answer = await press(app, buyer, other)
        expect(answer.json()).toMatchObject(already(order.number))
        expect(answer.headers['cache-control']).toBe('no-store')
        for (const typed of [...Object.values(BUYER), 'other@example.com']) expect(answer.body).not.toContain(typed)
        expect(await addressesOf(order.number)).toEqual([KEPT])
        expect(await orders()).toBe(before)
      },
    )

    it('at the same moment with another address, one order is made, and the other one hears so', async () => {
      const { buyer, opened, press: first } = await atCheckout(app, [['COAT-M', 1]])
      const second = () => press(app, buyer, { ...purchaseOf(opened), town: 'Sfax' })
      const held = `SELECT 1 FROM bag WHERE id = '${opened.key}' FOR UPDATE`
      const [bought, late] = await savesDuring(pool, held, [first, second], 'ROLLBACK')
      const { number } = bought!.json<Order>()
      expect(late!.json()).toMatchObject(already(number))
      expect(await addressesOf(number)).toEqual([KEPT])
    })

    it('another browser is told nothing of it, whatever address it sends', async () => {
      const { opened } = await buy(app, [['COAT-M', 1]])
      const thief = await atCheckout(app, [['COAT-M', 1]])
      const sent = { ...purchaseOf(opened), town: 'Sfax' }
      expect((await press(app, thief.buyer, sent)).json()).toMatchObject({
        type: '/problems/refused',
        fields: [{ field: '/key', code: 'unknown' }],
      })
    })

    it('for an order without an address, such as an old one: the order is there, and none is added', async () => {
      const { order, press: again } = await buy(app, [['COAT-M', 1]])
      await pool.query('DELETE FROM order_address WHERE order_id = (SELECT id FROM "order" WHERE number = $1)', [
        order.number,
      ])
      expect((await again()).json()).toMatchObject(already(order.number))
      expect(await addressesOf(order.number)).toEqual([])
    })
  })

  describe('is remembered for this browser', () => {
    it('for one day: the number of its last order in this country, and nothing else', async () => {
      const { buyer, order } = await buy(app, [['COAT-M', 1]])
      const answer = await lastOf(buyer)
      expect(answer.json()).toEqual({ number: order.number })
      expect(answer.headers['cache-control']).toBe('no-store')

      // A second purchase of the same browser.
      await buyer.add('COAT-M', 1, HERE)
      const opened = await buyer.opened(HERE)
      const second = (await press(app, buyer, purchaseOf(opened))).json<Order>()
      expect((await lastOf(buyer)).json()).toEqual({ number: second.number })
      await madeAgo(second.number, 25)
      expect((await lastOf(buyer)).json()).toEqual({ number: order.number })
      await madeAgo(order.number, 23.9)
      expect((await lastOf(buyer)).json()).toEqual({ number: order.number })
      await madeAgo(order.number, 24.1)
      expect((await lastOf(buyer)).json()).toEqual({ number: null })
    })

    it('in each country by itself', async () => {
      await giveRule(pool, 'fr')
      const { buyer, order } = await buy(app, [['COAT-M', 1]])
      const inFrance = { country: 'fr' satisfies Country } as const
      expect((await lastOf(buyer, inFrance)).json()).toEqual({ number: null })
      await payingIn('fr', async () => {
        await buyer.add('COAT-M', 1, inFrance)
        const answer = await press(app, buyer, purchaseOf(await buyer.opened(inFrance)), inFrance)
        expect((await lastOf(buyer, inFrance)).json()).toEqual({ number: answer.json<Order>().number })
      })
      expect((await lastOf(buyer)).json()).toEqual({ number: order.number })
    })

    it('and not for another one, nor once the order has lost its fingerprint. The key finds it no longer either', async () => {
      const { buyer, order, press: again } = await buy(app, [['COAT-M', 1]])
      const none = { number: null }
      expect((await lastOf(browser(app))).json()).toEqual(none)
      expect((await lastOf({ cookie: `bag-ziwi=${'n'.repeat(43)}` })).json()).toEqual(none)

      await pool.query('UPDATE "order" SET fingerprint = NULL WHERE number = $1', [order.number])
      expect((await lastOf(buyer)).json()).toEqual(none)
      expect((await again()).json()).toMatchObject({ fields: [{ field: '/key', code: 'unknown' }] })
      expect(await addressesOf(order.number)).toEqual([KEPT])
    })
  })
})

describe('without a database', () => {
  it('nobody asks it for the last order of a browser without a cookie', async () => {
    const app = await startApp({ DATABASE_URL: 'postgresql://ziwi:ziwi@127.0.0.1:1/ziwi' })
    try {
      const answer = await app.inject('/api/shop/ziwi/orders/last?country=tn')
      expect(answer.json()).toEqual({ number: null })
      expect((await app.inject('/api/shop/ziwi/orders/last')).json()).toMatchObject({
        fields: [{ field: 'country', code: 'missing' }],
      })
    } finally {
      await app.close()
    }
  })
})
