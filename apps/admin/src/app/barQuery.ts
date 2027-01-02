import { mutationOptions, queryOptions } from '@tanstack/react-query'
import { adminBarOne, adminBarSave, type AdminBarSaveData } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

/** The bar as its form sends it: every text, and the version that was opened. */
export type SentBar = AdminBarSaveData['body']

export const barQuery = queryOptions({
  queryKey: ['bar'],
  queryFn: async ({ signal }) => {
    const { data } = await adminBarOne({
      client: api,
      path: { shop: shopHere() },
      signal: answerWithin(signal),
      throwOnError: true,
    })
    return data
  },
  // Say at once what is true now; the person can try again.
  retry: false,
  // The API may run on this machine, so ask even when the browser is offline.
  networkMode: 'always',
})

export const barSave = mutationOptions({
  mutationFn: async ({ version, countries }: SentBar) => {
    const body = { version, countries }
    const { data } = await adminBarSave({
      client: api,
      path: { shop: shopHere() },
      body,
      signal: answerWithin(),
      throwOnError: true,
    })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    // An answer from before the save may still be on its way, with the old texts.
    void client.cancelQueries({ queryKey: barQuery.queryKey })
    client.setQueryData(barQuery.queryKey, kept)
  },
  networkMode: 'always',
})
