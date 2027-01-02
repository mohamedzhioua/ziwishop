import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { fillIn } from '../src/fill-in.js'
import type { Customer, CustomerList } from '../src/modules/order/customer-answers.js'
import { inEachCurrency, plainProduct, startApp } from './support/app.js'
import { useDatabase } from './support/database.js'
import { madeOrder, type Made } from './support/made-orders.js'
import { buy, BUYER, giveRule } from './support/purchase.js'
import { questionsOf } from './support/questions.js'
import { idOfOrder, staff } from './support/staff.js'

const DAY = 24 * 60 * 60_000
const tnd = (amount: number) => ({ amount, currency: 'TND' })
const eur = (amount: number) => ({ amount, currency: 'EUR' })
const gbp = (amount: number) => ({ amount, currency: 'GBP' })

describe('the customers, for staff', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  /** An order that was made so many days ago. */
  const made = (ago: number, order: Made = {}) => madeOrder(pool, { at: new Date(Date.now() - ago * DAY), ...order })
  const ask = (body: object) => app.inject({ method: 'POST', url: '/api/admin/ziwi/customers/search', payload: body })
  const search = async (typed: string | null = null, more: object = {}) => {
    const answer = await ask({ search: typed, ...more })
    if (answer.statusCode !== 200) throw new Error(`staff got ${answer.statusCode}: ${answer.body}`)
    return answer.json<CustomerList>()
  }
  const names = async (typed: string | null = null, more: object = {}) =>
    (await search(typed, more)).customers.map(({ name }) => name)
  const one = async (id: string, query = '') =>
    (await app.inject(`/api/admin/ziwi/customers/${id}${query}`)).json<Customer>()

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    const variants = ['S', 'M'].map((size) => ({ size, code: `COAT-${size}`, prices: inEachCurrency(5900) }))
    await fillIn(app, plainProduct('Coat', { colours: [{ texts: { en: { name: 'Navy' } }, variants }] }), 50)
    await giveRule(pool, 'tn', { delivery: 7000, freeFrom: null })
  })
  beforeEach(async () => {
    await pool.query('TRUNCATE "order" CASCADE')
  })
  afterAll(() => app.close())

  it('are read from the orders: one for each e-mail address, whatever its capitals, called as in the newest order', async () => {
    const { order } = await buy(app, [['COAT-M', 2]])
    const id = await idOfOrder(pool, order.number)
    await made(3, { email: 'AMAL@Example.com', name: 'A. Exemple', lines: [[1, 1000]] })
    await made(2, { email: 'sami@example.com', name: 'Sami Exemple', lines: [[1, 500]] })

    const answer = await ask({ search: null })
    expect(answer.headers['cache-control']).toBe('no-store')
    const { customers, ...page } = answer.json<CustomerList>()
    expect(page).toEqual({ page: 1, size: 24, total: 2 })
    expect(customers).toMatchObject([{ name: BUYER.name }, { name: 'Sami Exemple' }])
    expect(customers[0]).toEqual({
      id,
      name: BUYER.name,
      email: BUYER.email,
      lastOrderedAt: expect.any(String) as string,
      orders: 2,
      cancelled: 0,
      bought: [{ country: 'tn', orders: 2, total: tnd(2 * 177_000 + 7000 + 1000) }],
    })
  })

  it('have a sum for each country, in its currency, and never one across two', async () => {
    await made(1, { country: 'fr', lines: [[2, 5900]], delivery: 495 })
    await made(2, { country: 'gb', lines: [[1, 4900]] })
    await made(3, {
      country: 'fr',
      lines: [
        [1, 100, 30],
        [3, 10],
      ],
    })
    await made(4, { country: 'tn', lines: [[1, 89_000]], delivery: 7000 })
    await made(5, { country: 'gb', currency: 'EUR', lines: [[1, 3]] })
    const [customer] = (await search()).customers
    expect(customer!.orders).toBe(5)
    expect(customer!.bought).toEqual([
      { country: 'tn', orders: 1, total: tnd(96_000) },
      { country: 'fr', orders: 2, total: eur(2 * 5900 + 495 + 70 + 30) },
      { country: 'gb', orders: 1, total: eur(3) },
      { country: 'gb', orders: 1, total: gbp(4900) },
    ])
  })

  it('bought what is not cancelled, paid or not: a cancelled order is counted beside it and costs nothing', async () => {
    await made(1, { lines: [[1, 1000]], isPaid: true })
    await made(2, { lines: [[1, 200]] })
    await made(3, { lines: [[1, 9999]], isCancelled: true })
    await made(4, { email: 'sami@example.com', isCancelled: true })
    expect((await search()).customers).toMatchObject([
      { orders: 3, cancelled: 1, bought: [{ orders: 2, total: tnd(1200) }] },
      { email: 'sami@example.com', orders: 1, cancelled: 1, bought: [] },
    ])
  })

  it('whose address is gone appear nowhere, by no search and by none of their orders', async () => {
    const erased = await made(1, { hasNoAddress: true })
    const other = await made(2)
    expect(await names()).toEqual([BUYER.name])
    expect((await search()).total).toBe(1)
    expect((await app.inject(`/api/admin/ziwi/customers/${erased}`)).statusCode).toBe(404)
    await pool.query('DELETE FROM order_address')
    expect(await search()).toMatchObject({ total: 0, customers: [] })
    expect(await search('amal')).toMatchObject({ total: 0, customers: [] })
    expect((await app.inject(`/api/admin/ziwi/customers/${other}`)).statusCode).toBe(404)
  })

  it('stand in the order of their newest order, and are cut into pages', async () => {
    for (const [at, name] of ['a', 'b', 'c', 'd', 'e'].entries()) {
      await made(at + 1, { email: `${name}@example.com`, name })
    }
    await made(0.5, { email: 'd@example.com', name: 'd' })
    expect(await names()).toEqual(['d', 'a', 'b', 'c', 'e'])
    expect(await names(null, { page: 2, size: 2 })).toEqual(['b', 'c'])
    expect(await search(null, { page: 4, size: 2 })).toMatchObject({ page: 4, total: 5, customers: [] })
    expect(await search(null, { page: 2 ** 31 - 1, size: 100 })).toMatchObject({ total: 5, customers: [] })
  })

  it('are found by a part of the name of any of their orders, or of the e-mail address, whatever the capitals', async () => {
    await made(1, { name: 'Mélanie Exemple', email: 'melanie@example.com' })
    await made(2, { name: 'M. Dupont', email: 'melanie@example.com' })
    await made(3, { name: 'أمل المثال', email: 'amal_1@example.com' })
    for (const [typed, found] of [
      ['MÉLANIE', ['Mélanie Exemple']],
      ['dupont', ['Mélanie Exemple']],
      ['Melanie@', ['Mélanie Exemple']],
      // Copied from another program, with signs that nobody sees.
      ['\u202amelanie@example.com\u202c', ['Mélanie Exemple']],
      ['أمل', ['أمل المثال']],
      ['  ', ['Mélanie Exemple', 'أمل المثال']],
      ['example.com', ['Mélanie Exemple', 'أمل المثال']],
      // None of these is a sign for "anything".
      ['%', []],
      ['l_1', ['أمل المثال']],
      ['a_a', []],
      ["' OR true --", []],
    ] as const) {
      expect(await names(typed), typed).toEqual(found)
    }
    expect((await search('dupont')).total).toBe(1)
    // The sums are those of all orders of a customer, not only of the ones that were found.
    expect((await search('dupont')).customers).toMatchObject([{ orders: 2 }])
  })

  it('are found on their page by any of their orders: with their past orders, as the list of orders shows them', async () => {
    const old = await made(9, { email: 'Amal@example.com', name: 'A.', phone: null, isCancelled: true })
    const newest = await made(1, { country: 'fr', lines: [[2, 5900]] })
    await made(5, { email: 'sami@example.com' })
    const answer = await app.inject(`/api/admin/ziwi/customers/${old}`)
    expect(answer.headers['cache-control']).toBe('no-store')
    const { orders: listed } = await staff(app).list()
    expect(answer.json()).toEqual({
      id: newest,
      name: BUYER.name,
      email: BUYER.email,
      phone: BUYER.phone,
      lastOrderedAt: expect.any(String) as string,
      orders: 2,
      cancelled: 1,
      bought: [{ country: 'fr', orders: 1, total: eur(11_800) }],
      pastOrders: {
        page: 1,
        size: 24,
        total: 2,
        orders: [newest, old].map((id) => listed.find((row) => row.id === id)),
      },
    })
    expect(await one(newest)).toEqual(answer.json())
    expect((await one(old, '?page=2&size=1')).pastOrders).toMatchObject({
      page: 2,
      size: 1,
      total: 2,
      orders: [{ id: old }],
    })
    expect((await one(old, '?page=3&size=1')).pastOrders).toMatchObject({ total: 2, orders: [] })
  })

  it('cost the database the same few questions, however many there are', async () => {
    for (let at = 1; at <= 5; at += 1) await made(at, { email: `${at}@example.com` })
    const id = await made(1)
    // Each connection that the pool opens asks one thing more. After this, as many are open as either of the two needs.
    await search()
    await one(id)
    const asked = (size: number) => questionsOf(() => search(null, { size }))
    expect([await asked(1), await asked(6)]).toEqual([4, 4])
    expect(await questionsOf(() => one(id))).toBeLessThanOrEqual(6)
  })

  it('are refused a wrong question. No address of a request takes what somebody types', async () => {
    const fields = async (body: object) => (await ask(body)).json<{ fields: object[] }>().fields
    expect(await fields({ page: 0, size: 101, search: 'x'.repeat(101) })).toEqual([
      { field: '/page', code: 'too-small' },
      { field: '/size', code: 'too-large' },
      { field: '/search', code: 'too-long' },
    ])
    expect(await fields({ search: 'a\0' })).toEqual([{ field: '/search', code: 'not-valid' }])
    expect((await app.inject(`/api/admin/ziwi/customers/${BUYER.email}`)).json()).toMatchObject({
      fields: [{ field: 'id', code: 'not-valid' }],
    })
    expect((await app.inject(`/api/admin/ziwi/customers?search=${BUYER.name}`)).statusCode).toBe(404)
    expect((await app.inject(`/api/admin/ziwi/customers/${randomUUID()}`)).statusCode).toBe(404)
  })
})
