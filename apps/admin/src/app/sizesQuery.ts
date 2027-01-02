import { mutationOptions, queryOptions } from '@tanstack/react-query'
import { adminSizesList, adminSizesSave, type AdminSizesSaveData } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

/** The sizes as the form sends them. One without an id is new. */
export type SentSizes = AdminSizesSaveData['body']['sizes']

export const sizesQuery = queryOptions({
  queryKey: ['sizes'],
  queryFn: async ({ signal }) => {
    const { data } = await adminSizesList({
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

export const sizesSave = mutationOptions({
  mutationFn: async (sizes: SentSizes) => {
    const { data } = await adminSizesSave({
      client: api,
      path: { shop: shopHere() },
      body: { sizes },
      signal: answerWithin(),
      throwOnError: true,
    })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    // An answer from before the save may still be on its way, with the old list.
    void client.cancelQueries({ queryKey: sizesQuery.queryKey })
    client.setQueryData(sizesQuery.queryKey, kept)
    // The list of products names the sizes too. It forgets what it showed, so that nobody sees an old name there.
    void client.resetQueries({ queryKey: ['products'] })
  },
  networkMode: 'always',
})
