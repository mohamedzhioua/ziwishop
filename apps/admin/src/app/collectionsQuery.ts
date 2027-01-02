import { mutationOptions, queryOptions } from '@tanstack/react-query'
import {
  adminCollectionsAdd,
  adminCollectionsList,
  adminCollectionsSave,
  adminCollectionsSaveOrder,
  type AdminCollectionsAddData,
  type Collection,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

/** A collection as its form holds it, with the version that was opened. One without an id is new. */
export type SentCollection = AdminCollectionsAddData['body'] & ({ id: string; version: number } | { id?: undefined })

/** All collections of the shop, in the order of staff. */
export const collectionsQuery = queryOptions({
  queryKey: ['collections'],
  queryFn: async ({ signal }) => {
    const { data } = await adminCollectionsList({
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

const { queryKey } = collectionsQuery

export const collectionSave = mutationOptions({
  mutationFn: async (collection: SentCollection) => {
    const { id, texts } = collection
    const options = { client: api, path: { shop: shopHere() }, signal: answerWithin(), throwOnError: true } as const
    const { data } = id
      ? await adminCollectionsSave({
          ...options,
          path: { shop: shopHere(), id },
          body: { version: collection.version, texts },
        })
      : await adminCollectionsAdd({ ...options, body: { texts } })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    // An answer from before the save may still be on its way, with the old name.
    void client.cancelQueries({ queryKey })
    client.setQueryData(queryKey, (list) => {
      const at = list?.collections.findIndex(({ id }) => id === kept.id) ?? -1
      // The API puts a new one behind all others.
      return list && { ...list, collections: at < 0 ? [...list.collections, kept] : list.collections.with(at, kept) }
    })
  },
  networkMode: 'always',
})

/** Keeps the order of the collections. */
export const collectionOrderSave = mutationOptions({
  mutationFn: async (sorted: Collection[]) => {
    const { data } = await adminCollectionsSaveOrder({
      client: api,
      path: { shop: shopHere() },
      body: { collections: sorted.map(({ id, version }) => ({ id, version })) },
      signal: answerWithin(),
      throwOnError: true,
    })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    // An answer from before the save may still be on its way, with the old order.
    void client.cancelQueries({ queryKey })
    client.setQueryData(queryKey, kept)
  },
  networkMode: 'always',
})
