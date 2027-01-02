import { queryOptions } from '@tanstack/react-query'
import { adminOrdersOne } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { asking } from './productQuery'

/** One order. Its key begins as those of the list, so an act on one of the two pages reaches the other as well. */
export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: ['orders', 'one', id],
    queryFn: async ({ signal }) => {
      const { data } = await adminOrdersOne({
        client: api,
        path: { shop: shopHere(), id },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    // As the list: a page that stays open says how long the order waits, and what a colleague did.
    refetchInterval: 60_000,
    ...asking,
  })
