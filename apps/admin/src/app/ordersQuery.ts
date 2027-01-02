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
import { shopHere } from '../lib/shop'
import { asking } from './productQuery'

/**
 * What the address of the list says: a tab, a page of it, and only the orders that hold a variant, the one with a number, or those
 * whose customer got no e-mail.
 */
export type AskedOrders = Pick<
  NonNullable<AdminOrdersListData['query']>,
  'tab' | 'page' | 'variant' | 'number' | 'mail'
>

/** One page of a tab, with the counts of all tabs. While another one is on its way, the one before stays on the screen. */
export const ordersQuery = (asked: AskedOrders) =>
  queryOptions({
    queryKey: ['orders', asked],
    queryFn: async ({ signal }) => {
      const { data } = await adminOrdersList({
        client: api,
        path: { shop: shopHere() },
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

/** What staff can do, in the order of an order's life. What nobody can take back comes last. */
export const orderActs = ['confirm', 'money-received', 'money-taken-back', 'cancel'] as const satisfies OrderAct[]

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
    const options = { client: api, path: { shop: shopHere() }, signal: answerWithin(), throwOnError: true } as const
    const { data } =
      sent.act === 'cancel'
        ? await adminOrdersCancel({ ...options, body: { orders, reason: sent.reason } })
        : await routes[sent.act]({ ...options, body: { orders } })
    return data
  },
  // Also when no answer came: the page then says that nobody knows what was changed, with the list of now under it.
  onSettled: async (_answer, _error, { act }, _result, { client }) => {
    // The other tabs, and the pages of orders, forget what they showed: nobody sees an order there as it was before.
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
