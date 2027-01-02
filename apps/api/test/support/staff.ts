import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import type { AdminOrder, AdminOrderList, OrderAct, OrdersActedOn } from '../../src/modules/order/staff-answers.js'

/** Whoever works in the admin with the orders. Until plan 07 nobody signs in. */
export function staff(app: NestFastifyApplication) {
  const ask = (path: string) => app.inject(`/api/admin/ziwi/orders${path}`)
  const send = (act: OrderAct, orders: string[], more: object = {}) =>
    app.inject({
      method: 'POST',
      url: `/api/admin/ziwi/orders/${act}`,
      payload: { ...(act === 'cancel' ? { reason: 'buyer-asked' } : {}), orders, ...more },
    })
  const right = async <Answer>(answer: ReturnType<typeof ask>) => {
    const { statusCode, body } = await answer
    if (statusCode !== 200) throw new Error(`staff got ${statusCode}: ${body}`)
    return JSON.parse(body) as Answer
  }
  return {
    ask,
    send,
    list: (query = '') => right<AdminOrderList>(ask(query)),
    one: (id: string) => right<AdminOrder>(ask(`/${id}`)),
    /** Does this to each of these orders. */
    does: (act: OrderAct, ...orders: string[]) => right<OrdersActedOn>(send(act, orders)),
  }
}

/** What an act says when it was done to all of these, and what it says when it was refused for this one. */
export const done = (...orders: string[]) => ({ done: orders, refused: [] })
export const refused = (id: string, why: string) => ({ done: [], refused: [{ id, why }] })

export const idOfOrder = async (pool: Pool, number: string) =>
  (await pool.query<{ id: string }>('SELECT id FROM "order" WHERE number = $1', [number])).rows[0]!.id

/** Everything about an order that an act may change: its row, its history from the first line on, its payments, its promises. */
export async function kept(pool: Pool, id: string) {
  const { rows } = await pool.query<{ order: object; history: string[]; payments: string[]; promised: number }>(
    `SELECT jsonb_build_object('payment', payment_state, 'delivery', delivery_state, 'confirmed', confirmed_at IS NOT NULL,
         'cancelled', cancelled_at IS NOT NULL, 'reason', cancel_reason) AS order,
       ARRAY(SELECT event FROM order_history WHERE order_id = $1 ORDER BY id) AS history,
       ARRAY(SELECT state FROM payment WHERE order_id = $1) AS payments,
       (SELECT coalesce(sum(pieces), 0)::int FROM promised_pieces WHERE holder = $1) AS promised
     FROM "order" WHERE id = $1`,
    [id],
  )
  return rows[0]!
}
