import { keepPreviousData, mutationOptions, queryOptions } from '@tanstack/react-query'
import {
  adminOrdersCancel,
  adminOrdersConfirm,
  adminOrdersList,
  adminPaymentsReceived,
  adminPaymentsTakenBack,
  type AdminOrdersListData,
  type CancelReason,
  type ListedOrder,
  type OrderAct,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { asking } from './productQuery'

/** What the address of the list says: a tab, a page of it, and only the orders that hold a variant, or the one with a number. */
export type AskedOrders = Pick<NonNullable<AdminOrdersListData['query']>, 'tab' | 'page' | 'variant' | 'number'>

/** One page of a tab, with the counts of all tabs. While another one is on its way, the one before stays on the screen. */
export const ordersQuery = (asked: AskedOrders) =>
  queryOptions({
    queryKey: ['orders', asked],
    queryFn: async ({ signal }) => {
      const { data } = await adminOrdersList({
        client: api,
        query: asked,
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    placeholderData: keepPreviousData,
    // A page that stays open says how long each order waits, and shows the new ones.
    refetchInterval: 60_000,
    ...asking,
  })

/** One act for each of these orders. A cancel says why. */
export type OrdersToAct = { orders: Pick<ListedOrder, 'id' | 'number'>[] } & (
  { act: 'cancel'; reason: CancelReason } | { act: Exclude<OrderAct, 'cancel'> }
)

const routes = {
  confirm: adminOrdersConfirm,
  'money-received': adminPaymentsReceived,
  'money-taken-back': adminPaymentsTakenBack,
}

export const ordersAct = mutationOptions({
  mutationFn: async (sent: OrdersToAct) => {
    const orders = sent.orders.map(({ id }) => id)
    const options = { client: api, signal: answerWithin(), throwOnError: true } as const
    const { data } =
      sent.act === 'cancel'
        ? await adminOrdersCancel({ ...options, body: { orders, reason: sent.reason } })
        : await routes[sent.act]({ ...options, body: { orders } })
    return data
  },
  // Also when no answer came: the page then says that nobody knows what was changed, with the list of now under it.
  onSettled: async (_answer, _error, { act }, _result, { client }) => {
    // The other tabs forget what they showed, so that nobody sees an order there that has left it.
    client.removeQueries({ queryKey: ['orders'], type: 'inactive' })
    if (act === 'cancel') {
      // Its pieces are free again. These say how many are promised.
      void client.resetQueries({ queryKey: ['product'] })
      void client.resetQueries({ queryKey: ['products', 'low-stock'] })
    }
    await client.invalidateQueries({ queryKey: ['orders'] })
  },
  networkMode: 'always',
})
