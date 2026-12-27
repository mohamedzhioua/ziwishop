import { mutationOptions, queryOptions } from '@tanstack/react-query'
import {
  adminProductsAdd,
  adminProductsList,
  adminProductsOne,
  adminProductsSave,
  type AdminProductsSaveData,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'

type Body = AdminProductsSaveData['body']
type Colour = Body['colours'][number]

/** A size of a colour. `typed` is its price as somebody wrote it, and `price` what was read there: null when it is none. */
export type SentVariant = Colour['variants'][number] & { typed?: string }
/** A colour with its sizes. A new one has no id yet, and is known by its key. */
export type SentColour = Omit<Colour, 'variants'> & { key?: symbol; variants: SentVariant[] }
/** A product as its form holds it, with the version that was opened. One without an id is new. */
export type SentProduct = Pick<Body, 'texts'> & { colours: SentColour[] } & (
    { id: string; version: number } | { id?: undefined }
  )

const asking = {
  // Say at once what is true now; the person can try again.
  retry: false,
  // The API may run on this machine, so ask even when the browser is offline.
  networkMode: 'always',
} as const

export const productQuery = (id: string) =>
  queryOptions({
    queryKey: ['product', id],
    queryFn: async ({ signal }) => {
      const { data } = await adminProductsOne({
        client: api,
        path: { id },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    ...asking,
  })

/** Which language is the main one. A new product has no answer of its own, so the one about the list says it. */
export const mainLanguageQuery = queryOptions({
  queryKey: ['main-language'],
  queryFn: async ({ signal }) => {
    const { data } = await adminProductsList({
      client: api,
      query: { size: 1 },
      signal: answerWithin(signal),
      throwOnError: true,
    })
    return data.mainLanguage
  },
  ...asking,
})

export const productSave = mutationOptions({
  mutationFn: async (product: SentProduct) => {
    const { id, texts } = product
    // Without what only the form needs.
    const colours = product.colours.map(({ id, texts, variants }) => ({
      id,
      texts,
      variants: variants.map(({ id, sizeId, code, price }) => ({ id, sizeId, code, price })),
    }))
    const options = { client: api, signal: answerWithin(), throwOnError: true } as const
    const { data } = id
      ? await adminProductsSave({ ...options, path: { id }, body: { version: product.version, texts, colours } })
      : await adminProductsAdd({ ...options, body: { texts } })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    const { queryKey } = productQuery(kept.id)
    // An answer from before the save may still be on its way, with the old texts.
    void client.cancelQueries({ queryKey })
    client.setQueryData(queryKey, kept)
    // The list names the product too. It forgets what it showed, so that nobody sees the old name there.
    void client.resetQueries({ queryKey: ['products'] })
  },
  networkMode: 'always',
})
