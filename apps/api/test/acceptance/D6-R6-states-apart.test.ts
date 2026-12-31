import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fillIn } from '../../src/fill-in.js'
import { plainProduct, startApp } from '../support/app.js'
import { useDatabase } from '../support/database.js'
import { buy } from '../support/purchase.js'
import { done, idOfOrder, refused, staff } from '../support/staff.js'

describe('money that comes in moves no delivery, and a cancelled order moves neither', { tags: ['database'] }, () => {
  const { url, pool } = useDatabase()
  let app: NestFastifyApplication

  const newOrder = async () => await idOfOrder(pool, (await buy(app, [['COAT-NAVY-M', 1]])).order.number)
  /** Both states, and what happened, the newest first. */
  const now = async (id: string) => {
    const { paymentState, deliveryState, history } = await staff(app).one(id)
    return [paymentState, deliveryState, history.map(({ event }) => event)]
  }

  beforeAll(async () => {
    app = await startApp({ DATABASE_URL: url })
    await fillIn(app, plainProduct('Coat'), 20)
  })
  afterAll(() => app.close())

  it('money that came: the payment is paid, and the parcel is as little sent as before. Each change is in the history', async () => {
    const id = await newOrder()
    expect(await now(id)).toEqual(['waiting', 'not-sent', ['ordered']])
    expect(await staff(app).does('money-received', id)).toEqual(done(id))
    expect(await now(id)).toEqual(['paid', 'not-sent', ['paid', 'ordered']])
  })

  it('a cancelled order: both states stay as they were, and no money can move the first one any more', async () => {
    const id = await newOrder()
    expect(await staff(app).does('cancel', id)).toEqual(done(id))
    const cancelled = ['waiting', 'not-sent', ['cancelled', 'ordered']]
    expect(await now(id)).toEqual(cancelled)
    expect(await staff(app).does('money-received', id)).toEqual(refused(id, 'is-cancelled'))
    expect(await now(id)).toEqual(cancelled)
  })

  it('money that was marked by mistake is taken back. Both lines stand in the history, and then the order can be cancelled', async () => {
    const id = await newOrder()
    await staff(app).does('money-received', id)
    expect(await staff(app).does('cancel', id)).toEqual(refused(id, 'is-paid'))
    expect(await staff(app).does('money-taken-back', id)).toEqual(done(id))
    expect(await now(id)).toEqual(['waiting', 'not-sent', ['not-paid', 'paid', 'ordered']])
    expect(await staff(app).does('cancel', id)).toEqual(done(id))
    expect(await now(id)).toEqual(['waiting', 'not-sent', ['cancelled', 'not-paid', 'paid', 'ordered']])
  })
})
