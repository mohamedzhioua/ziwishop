import { randomUUID } from 'node:crypto'
import { ConsoleLogger } from '@nestjs/common'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import { ORDER_ACTS, ORDER_TABS, type OrderAct } from '../src/modules/order/staff-answers.js'
import { StockService } from '../src/modules/stock/stock.service.js'
import { plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { savesDuring, whileItWaits } from './support/meeting.js'
import { expectSums, letItRunOut } from './support/promises.js'
import { atCheckout, buy, BUYER } from './support/purchase.js'
import { done, idOfOrder, kept, refused, staff } from './support/staff.js'

describe('what staff do with an order', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication
  let coats = 0
  /** The code of a new coat for each test. There are 5 pieces of it. */
  let coat: string

  const newOrder = async (pieces = 1) => await idOfOrder(pool, (await buy(app, [[coat, pieces]])).order.number)
  /** As if this had happened to an order before. */
  const make = (id: string, change: string) => pool.query(`UPDATE "order" SET ${change} WHERE id = $1`, [id])
  const holdsOrder = (id: string) => `SELECT 1 FROM "order" WHERE id = '${id}' FOR UPDATE`
  const holdsStock = () =>
    `SELECT 1 FROM stock WHERE variant_id = (SELECT id FROM variant WHERE code = '${coat}') FOR UPDATE`
  const free = async () =>
    (
      await pool.query<{ free: number }>(
        `SELECT pieces - promised AS free FROM stock JOIN variant ON variant.id = variant_id WHERE code = $1`,
        [coat],
      )
    ).rows[0]!.free

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
  })
  beforeEach(async () => {
    coats += 1
    coat = `COAT${coats}-NAVY-M`
    await fillIn(app, plainProduct(`Coat ${coats}`), 5)
  })
  afterEach(() => expectSums(pool))
  afterAll(() => app.close())

  const CONFIRMED = 'confirmed_at = now()'
  const PAID = `payment_state = 'paid'`
  const CANCELLED = `cancelled_at = now(), cancel_reason = 'other'`
  /** An order as it can be, the tabs on which it stands, what comes next, and why each act is refused. Null: it can be done. */
  const STATES: [string, string, string[], OrderAct | null, Record<OrderAct, string | null>][] = [
    [
      'new',
      'needs_call = true',
      ['to-confirm'],
      'confirm',
      { confirm: null, cancel: null, 'money-received': null, 'money-taken-back': 'is-not-paid' },
    ],
    [
      'confirmed',
      CONFIRMED,
      ['to-send'],
      'money-received',
      { confirm: 'is-confirmed', cancel: null, 'money-received': null, 'money-taken-back': 'is-not-paid' },
    ],
    [
      'paid, and nobody has called',
      PAID,
      ['to-confirm', 'to-send'],
      'confirm',
      { confirm: null, cancel: 'is-paid', 'money-received': 'is-paid', 'money-taken-back': null },
    ],
    [
      'confirmed and paid',
      `${CONFIRMED}, ${PAID}`,
      ['to-send'],
      null,
      { confirm: 'is-confirmed', cancel: 'is-paid', 'money-received': 'is-paid', 'money-taken-back': null },
    ],
    [
      'cancelled',
      `${CONFIRMED}, ${CANCELLED}`,
      ['cancelled'],
      null,
      {
        confirm: 'is-cancelled',
        cancel: 'is-cancelled',
        'money-received': 'is-cancelled',
        'money-taken-back': 'is-not-paid',
      },
    ],
    [
      'one that needs no call',
      'needs_call = false',
      [],
      'money-received',
      { confirm: 'needs-no-call', cancel: null, 'money-received': null, 'money-taken-back': 'is-not-paid' },
    ],
  ]

  it.each(STATES)(
    '%s: it stands on its tabs, its page offers exactly what can be done, and what is refused changes nothing',
    async (_, change, tabs, next, whyNot) => {
      const possible = ORDER_ACTS.filter((act) => whyNot[act] === null)
      const id = await newOrder()
      await make(id, change)
      const { number, ...order } = await staff(app).one(id)
      expect(order).toMatchObject({ tabs, next, acts: possible })
      // The database, which cuts the list, puts it on the same tabs.
      for (const tab of ORDER_TABS) {
        const { counts, orders } = await staff(app).list(`?tab=${tab}&number=${number}`)
        const isOnIt = tab === 'all' || tabs.includes(tab)
        expect(counts[tab], tab).toBe(isOnIt ? 1 : 0)
        expect(orders, tab).toMatchObject(isOnIt ? [{ id, tabs, acts: possible }] : [])
      }
      const before = await kept(pool, id)
      for (const act of ORDER_ACTS.filter((act) => whyNot[act] !== null)) {
        expect(await staff(app).does(act, id), act).toEqual(refused(id, whyNot[act]!))
      }
      expect(await kept(pool, id)).toEqual(before)
      for (const act of possible) {
        const other = await newOrder()
        await make(other, change)
        expect(await staff(app).does(act, other), act).toEqual(done(other))
        expect((await kept(pool, other)).history, act).toHaveLength(before.history.length + 1)
      }
    },
  )

  it('each writes what is so from then on, with its moment in the history. The payment says the same as the order', async () => {
    const from = Date.now()
    const id = await newOrder(2)
    await staff(app).does('confirm', id)
    await staff(app).does('money-received', id)
    const paid = { payment: 'paid', delivery: 'not-sent', confirmed: true, cancelled: false, reason: null }
    expect(await kept(pool, id)).toEqual({
      order: paid,
      history: ['ordered', 'confirmed', 'paid'],
      payments: ['paid'],
      promised: 2,
    })
    await staff(app).does('money-taken-back', id)
    expect(await kept(pool, id)).toMatchObject({ order: { payment: 'waiting' }, payments: ['waiting'], promised: 2 })
    expect(await free()).toBe(3)
    expect((await staff(app).send('cancel', [id], { reason: 'no-piece' })).json()).toEqual(done(id))
    expect(await kept(pool, id)).toEqual({
      order: { payment: 'waiting', delivery: 'not-sent', confirmed: true, cancelled: true, reason: 'no-piece' },
      history: ['ordered', 'confirmed', 'paid', 'not-paid', 'cancelled'],
      payments: ['waiting'],
      promised: 0,
    })
    expect(await free()).toBe(5)

    const { confirmedAt, cancelledAt, history } = await staff(app).one(id)
    for (const moment of [confirmedAt, cancelledAt, ...history.map((line) => line.moment)]) {
      const time = new Date(moment!).getTime()
      expect(time).toBeGreaterThanOrEqual(from)
      expect(time).toBeLessThanOrEqual(Date.now())
    }
  })

  describe('at the same moment as somebody else', () => {
    // Another connection holds the order until both wait for it. So neither could know of the other when it began.
    it.each<[OrderAct, OrderAct, string | null, string]>([
      ['cancel', 'cancel', 'is-cancelled', 'cancelled'],
      ['confirm', 'confirm', 'is-confirmed', 'confirmed'],
      ['money-received', 'money-received', 'is-paid', 'paid'],
      ['cancel', 'money-received', 'is-cancelled', 'cancelled'],
      ['money-received', 'cancel', 'is-paid', 'paid'],
      ['cancel', 'confirm', 'is-cancelled', 'cancelled'],
      ['confirm', 'cancel', null, 'confirmed,cancelled'],
    ])('%s, and then %s: the second one hears what is so by now (%s)', async (first, second, why, happened) => {
      const id = await newOrder()
      const both = [first, second].map((act) => () => staff(app).send(act, [id]))
      const answers = await savesDuring(pool, holdsOrder(id), both, 'ROLLBACK')
      expect(answers.map((answer) => answer.json<object>())).toEqual([
        done(id),
        why === null ? done(id) : refused(id, why),
      ])
      const { history, promised, payments } = await kept(pool, id)
      expect(history).toEqual(['ordered', ...happened.split(',')])
      expect(promised).toBe(happened.includes('cancelled') ? 0 : 1)
      expect(payments).toEqual([happened === 'paid' ? 'paid' : 'waiting'])
    })

    it('a buyer who said yes on the phone meanwhile is not cancelled as one whom nobody reached', async () => {
      const id = await newOrder()
      const acts = [
        () => staff(app).send('confirm', [id]),
        () => staff(app).send('cancel', [id], { reason: 'not-confirmed' }),
      ]
      const answers = await savesDuring(pool, holdsOrder(id), acts, 'ROLLBACK')
      expect(answers.map((answer) => answer.json<object>())).toEqual([done(id), refused(id, 'is-confirmed')])
      expect(await kept(pool, id)).toMatchObject({ history: ['ordered', 'confirmed'], promised: 1 })

      // Paid as well: that it was confirmed is what makes the reason wrong.
      const cancel = async (id: string, reason: string) =>
        (await staff(app).send('cancel', [id], { reason })).json<object>()
      await staff(app).does('money-received', id)
      expect(await cancel(id, 'not-confirmed')).toEqual(refused(id, 'is-confirmed'))
      // Every other reason can be true of a confirmed one, and this one of an order that nobody confirmed.
      for (const reason of ['buyer-asked', 'no-piece', 'other']) {
        const other = await newOrder()
        await staff(app).does('confirm', other)
        expect(await cancel(other, reason), reason).toEqual(done(other))
      }
      const silent = await newOrder()
      expect(await cancel(silent, 'not-confirmed')).toEqual(done(silent))
    })

    it('money taken back twice is one line of the history', async () => {
      const id = await newOrder()
      await staff(app).does('money-received', id)
      const back = () => staff(app).send('money-taken-back', [id])
      const answers = await savesDuring(pool, holdsOrder(id), [back, back], 'ROLLBACK')
      expect(answers.map((answer) => answer.json<object>())).toEqual([done(id), refused(id, 'is-not-paid')])
      expect((await kept(pool, id)).history).toEqual(['ordered', 'paid', 'not-paid'])
    })

    it.each(['cancel', 'purchase'] as const)(
      'the last pieces are cancelled and bought: with the %s first, each piece has one owner at most',
      async (first) => {
        // This buyer has the key and the mark, but the time was over and somebody else bought all of it.
        const late = await atCheckout(app, [[coat, 5]])
        await letItRunOut(pool, late.opened.key)
        await app.get(StockService, { strict: false }).freeWhatRanOut(new Date())
        const id = await newOrder(5)

        const cancel = () => staff(app).send('cancel', [id])
        const isFirst = first === 'cancel'
        const acts = isFirst ? [cancel, late.press] : [late.press, cancel]
        const answers = await savesDuring(pool, holdsStock(), acts, 'ROLLBACK')
        const [cancelled, bought] = isFirst ? answers : answers.toReversed()
        expect(cancelled!.json()).toEqual(done(id))
        expect(bought!.statusCode, bought!.body).toBe(isFirst ? 200 : 409)
        if (!isFirst)
          expect(bought!.json()).toMatchObject({ fields: [{ field: '/lines/0/pieces', code: 'not-enough' }] })
        expect((await kept(pool, id)).promised).toBe(0)
        expect(await free()).toBe(isFirst ? 0 : 5)
      },
    )

    it('a cancel takes the order first, then its stock lines', async () => {
      const id = await newOrder()
      const answer = await whileItWaits(
        pool,
        holdsStock(),
        () => staff(app).send('cancel', [id]),
        async () => {
          const isFree = await pool.query('SELECT 1 FROM "order" WHERE id = $1 FOR UPDATE SKIP LOCKED', [id])
          expect(isFree.rowCount).toBe(0)
        },
      )
      expect(answer.json()).toEqual(done(id))
    })
  })

  describe('with many at once', () => {
    it('each is done for itself, and each that is refused is named with its reason', async () => {
      const [good, gone, paid, last] = [await newOrder(), await newOrder(), await newOrder(), await newOrder()]
      await staff(app).does('cancel', gone)
      await staff(app).does('money-received', paid)
      const nobody = randomUUID()
      // Named twice, and in capitals: it is one order.
      const sent = [good, gone, nobody, paid, last, good.toUpperCase()]
      expect(await staff(app).does('cancel', ...sent)).toEqual({
        done: [good, last],
        refused: [
          { id: gone, why: 'is-cancelled' },
          { id: nobody, why: 'unknown' },
          { id: paid, why: 'is-paid' },
        ],
      })
      expect(await free()).toBe(4)
      expect((await kept(pool, good)).history).toEqual(['ordered', 'cancelled'])
    })

    it('each has a save of its own: what is done stays, and is held no longer, while the next one waits', async () => {
      const [first, second] = [await newOrder(), await newOrder()]
      const answer = await whileItWaits(
        pool,
        holdsOrder(second),
        () => staff(app).send('cancel', [first, second]),
        async () => {
          expect(await kept(pool, first)).toMatchObject({ order: { cancelled: true }, promised: 0 })
          // The stock line of both is free too.
          expect(await staff(app).does('money-received', first)).toEqual(refused(first, 'is-cancelled'))
          expect((await pool.query(`${holdsStock()} SKIP LOCKED`)).rowCount).toBe(1)
        },
      )
      expect(answer.json()).toEqual(done(first, second))
    })

    it('one that somebody else holds is named as being saved, and holds up no other', async () => {
      const [held, second, third] = [await newOrder(), await newOrder(), await newOrder()]
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(holdsOrder(held))
        expect(await staff(app).does('confirm', held, second, third)).toEqual({
          done: [second, third],
          refused: [{ id: held, why: 'being-saved' }],
        })
      } finally {
        other.release(true)
      }
      expect(await staff(app).does('confirm', held)).toEqual(done(held))
    })

    it('all of them wait four seconds at most. One whose turn did not come by then is named too, and can be sent again', async () => {
      const held: string[] = []
      for (let at = 0; at < 5; at += 1) held.push(await newOrder())
      coat = `COAT${coats}LAST-NAVY-M`
      await fillIn(app, plainProduct(`Coat ${coats} last`), 5)
      const last = await newOrder()
      const other = await pool.connect()
      try {
        await other.query('BEGIN')
        await other.query(`SELECT 1 FROM "order" WHERE id IN (${held.map((id) => `'${id}'`).join()}) FOR UPDATE`)
        const from = performance.now()
        expect(await staff(app).does('confirm', ...held, last)).toEqual({
          done: [],
          refused: [...held, last].map((id) => ({ id, why: 'being-saved' })),
        })
        expect(performance.now() - from).toBeLessThan(5000)
        expect((await kept(pool, last)).history).toEqual(['ordered'])
        // The others are still held.
        expect(await staff(app).does('confirm', last)).toEqual(done(last))
      } finally {
        other.release(true)
      }
    }, 20_000)

    it('they are 1 to 100 real ids', async () => {
      const ids = (number: number) => Array.from({ length: number }, () => randomUUID())
      const wrong = async (body: object) =>
        (await app.inject({ method: 'POST', url: '/api/admin/ziwi/orders/cancel', payload: body })).json<{
          fields: object[]
        }>().fields
      const reason = 'other'
      expect(await wrong({ reason, orders: ids(101) })).toEqual([{ field: '/orders', code: 'too-long' }])
      expect(await wrong({ reason, orders: [] })).toEqual([{ field: '/orders', code: 'missing' }])
      expect(await wrong({ reason, orders: [...ids(1), 'K7MP-3XQ9'] })).toEqual([
        { field: '/orders/1', code: 'not-valid' },
      ])
      expect(await wrong({})).toEqual([
        { field: '/orders', code: 'missing' },
        { field: '/reason', code: 'missing' },
      ])
      expect(await wrong({ reason: 'she moved to Sfax', orders: ids(1) })).toEqual([
        { field: '/reason', code: 'unknown' },
      ])
      expect((await staff(app).does('confirm', ...ids(100))).refused).toHaveLength(100)
    })
  })

  it.each([
    ['cancel', `order_history ADD CONSTRAINT never CHECK (event <> 'cancelled') NOT VALID`],
    ['cancel', 'stock ADD CONSTRAINT never CHECK (promised > 0) NOT VALID'],
    ['money-received', `payment ADD CONSTRAINT never CHECK (state <> 'paid') NOT VALID`],
  ] as const)('%s: when a step of it fails nothing stays, and the log names nobody (%s)', async (act, broken) => {
    const id = await newOrder()
    const before = await kept(pool, id)
    const written: string[] = []
    const keep = (chunk: unknown) => written.push(String(chunk)) > 0
    const spies = [
      vi.spyOn(process.stdout, 'write').mockImplementation(keep),
      vi.spyOn(process.stderr, 'write').mockImplementation(keep),
    ]
    await pool.query(`ALTER TABLE ${broken}`)
    app.useLogger(new ConsoleLogger())
    let status: number
    try {
      status = (await staff(app).send(act, [id])).statusCode
    } finally {
      app.useLogger(false)
      for (const spy of spies) spy.mockRestore()
      await pool.query(`ALTER TABLE ${broken.split(' ')[0]!} DROP CONSTRAINT never`)
    }
    expect(status).toBe(500)
    expect(await kept(pool, id)).toEqual(before)
    const log = written.join('')
    expect(log).toContain('never')
    for (const typed of Object.values(BUYER)) expect(log).not.toContain(typed)
    expect(await staff(app).does(act, id)).toEqual(done(id))
  })
})
