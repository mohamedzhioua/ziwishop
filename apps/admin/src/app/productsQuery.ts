import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { adminProductsList } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

/** One page of the products. While the next page is on its way, the one before stays on the screen. */
export const productsQuery = (page: number) =>
  queryOptions({
    queryKey: ['products', page],
    queryFn: async ({ signal }) => {
      const { data } = await adminProductsList({
        client: api,
        path: { shop: shopHere() },
        query: { page },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    placeholderData: keepPreviousData,
    // Say at once what is true now; the person can try again.
    retry: false,
    // The API may run on this machine, so ask even when the browser is offline.
    networkMode: 'always',
  })
