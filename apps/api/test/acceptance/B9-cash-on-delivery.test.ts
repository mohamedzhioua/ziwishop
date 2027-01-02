import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { buy, BUYER } from '../support/purchase.js'
import { done, staff } from '../support/staff.js'

describe('an order to pay in cash waits on the list to confirm by phone', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  /** Which orders stand on a list, by their numbers, and how many hours each has waited. */
  const on = async (tab: string) =>
    (await staff(app).list(`?tab=${tab}`)).orders.map(({ number, waits }) => [number, waits && Math.floor(waits / 60)])
  const boughtAgo = async (hours: number) => {
    const { order } = await buy(app, [['COAT-NAVY-M', 1]])
    const then = new Date(Date.now() - hours * 60 * 60_000)
    await pool.query('UPDATE "order" SET ordered_at = $2 WHERE number = $1', [order.number, then])
    return order.number
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    await fillIn(app, plainProduct('Coat'), 3)
  })
  afterAll(() => app.close())

  it('the one that waits longest comes first. Whoever is called and says yes leaves it, and whoever is never reached is cancelled', async () => {
    const [second, first, third] = [await boughtAgo(5), await boughtAgo(50), await boughtAgo(1)]
    expect(await on('to-confirm')).toEqual([
      [first, 50],
      [second, 5],
      [third, 1],
    ])
    expect(await on('to-send')).toEqual([])
    const [reached, never] = (await staff(app).list('?tab=to-confirm')).orders.map(({ id }) => id) as [string, string]

    // Staff open it, and call the number that stands there.
    expect(await staff(app).one(reached)).toMatchObject({ address: { phone: BUYER.phone }, next: 'confirm' })
    expect(await staff(app).does('confirm', reached)).toEqual(done(reached))
    expect(await on('to-confirm')).toEqual([
      [second, 5],
      [third, 1],
    ])
    expect(await on('to-send')).toEqual([[first, null]])

    // Its piece can be bought again.
    const sold = await app.inject('/api/shop/ziwi/products/coat-navy?country=tn&language=en')
    expect(sold.json()).toMatchObject({ colour: { variants: [{ soldOut: true }] } })
    const cancelled = await staff(app).send('cancel', [never], { reason: 'not-confirmed' })
    expect(cancelled.json()).toEqual(done(never))
    expect(await on('to-confirm')).toEqual([[third, 1]])
    expect(await on('cancelled')).toEqual([[second, null]])
    expect(await staff(app).one(never)).toMatchObject({ cancelReason: 'not-confirmed', next: null })
    await buy(app, [['COAT-NAVY-M', 1]])
  })
})
