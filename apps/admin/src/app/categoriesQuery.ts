import { mutationOptions, queryOptions } from '@tanstack/react-query'
import {
  adminCategoriesAdd,
  adminCategoriesList,
  adminCategoriesSave,
  adminCategoriesSaveOrder,
  type AdminCategoriesAddData,
  type Category,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

/** A category as its form holds it, with the version that was opened. One without an id is new. */
export type SentCategory = AdminCategoriesAddData['body'] & ({ id: string; version: number } | { id?: undefined })

/** All categories of the shop, each right after the one that it stands under. */
export const categoriesQuery = queryOptions({
  queryKey: ['categories'],
  queryFn: async ({ signal }) => {
    const { data } = await adminCategoriesList({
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

const { queryKey } = categoriesQuery

export const categorySave = mutationOptions({
  mutationFn: async (category: SentCategory) => {
    const { id, parentId, texts } = category
    const options = { client: api, path: { shop: shopHere() }, signal: answerWithin(), throwOnError: true } as const
    const { data } = id
      ? await adminCategoriesSave({
          ...options,
          path: { shop: shopHere(), id },
          body: { version: category.version, parentId, texts },
        })
      : await adminCategoriesAdd({ ...options, body: { parentId, texts } })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    client.setQueryData(queryKey, (list) => {
      const at = list?.categories.findIndex(({ id }) => id === kept.id) ?? -1
      return list && { ...list, categories: at < 0 ? [...list.categories, kept] : list.categories.with(at, kept) }
    })
  },
  // Where it stands among the others, only the API knows. And what it refused may rest on a tree that is old: whoever chose
  // the place then sees the new one.
  onSettled: (_kept, _error, _sent, _result, { client }) => void client.invalidateQueries({ queryKey }),
  networkMode: 'always',
})

/** Keeps the order of the categories, each in its level. */
export const orderSave = mutationOptions({
  mutationFn: async (sorted: Category[]) => {
    const { data } = await adminCategoriesSaveOrder({
      client: api,
      path: { shop: shopHere() },
      body: { categories: sorted.map(({ id, version }) => ({ id, version })) },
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
