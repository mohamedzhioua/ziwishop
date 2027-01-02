import { queryOptions } from '@tanstack/react-query'
import { adminShopsList } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { asking } from './productQuery'

/** All shops. The one question about no shop, so it is asked before the admin knows which one it works for. */
export const shopsQuery = queryOptions({
  queryKey: ['shops'],
  queryFn: async ({ signal }) => {
    const { data } = await adminShopsList({ client: api, signal: answerWithin(signal), throwOnError: true })
    return data.shops
  },
  ...asking,
})
