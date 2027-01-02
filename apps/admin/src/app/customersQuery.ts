import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { adminCustomersOne, adminCustomersSearch } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { asking } from './productQuery'

// The keys of the first two begin as those of the orders: a customer is read from them, so an act on an order makes both forget.

/** One page of the customers. What somebody looks for goes out in a body, and stands in no address. */
export const customersQuery = (search: string | null, page?: number) =>
  queryOptions({
    queryKey: ['orders', 'customers', { search, page }],
    queryFn: async ({ signal }) => {
      const { data } = await adminCustomersSearch({
        client: api,
        path: { shop: shopHere() },
        body: { search, page },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    placeholderData: keepPreviousData,
    ...asking,
  })

/** The customer whose order this is, with one page of all their orders. */
export const customerQuery = (id: string, page?: number) =>
  queryOptions({
    queryKey: ['orders', 'customer', id, { page }],
    queryFn: async ({ signal }) => {
      const { data } = await adminCustomersOne({
        client: api,
        path: { shop: shopHere(), id },
        query: { page },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    placeholderData: keepPreviousData,
    ...asking,
  })

/**
 * What was looked for last. It is somebody's name or e-mail address, so it stands in the memory of this tab and nowhere else. That
 * is enough for the way back from a customer to the list.
 */
export const searchedQuery = queryOptions({
  queryKey: ['searched-customers'],
  queryFn: (): string | null => null,
  initialData: null,
  enabled: false,
  gcTime: Infinity,
})
