import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { adminLowStockList } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { asking } from './productQuery'

/** One page of what is low. It stands under the products: a change of a product, or of a size, makes both lists forget. */
export const lowStockQuery = (page: number) =>
  queryOptions({
    queryKey: ['products', 'low-stock', page],
    queryFn: async ({ signal }) => {
      const { data } = await adminLowStockList({
        client: api,
        path: { shop: shopHere() },
        query: { page },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    placeholderData: keepPreviousData,
    ...asking,
  })
