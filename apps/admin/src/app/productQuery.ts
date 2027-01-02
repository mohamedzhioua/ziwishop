import { mutationOptions, queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  adminProductsAdd,
  adminProductsHide,
  adminProductsList,
  adminProductsOne,
  adminProductsSave,
  adminProductsShow,
  type AdminProduct,
  type AdminProductsSaveData,
  type ColourPicture,
  type ColourNeed,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { wrongFields } from '../lib/wrongFields'
import { haveSamePictures } from './pictures'

type Body = AdminProductsSaveData['body']
type Colour = Body['colours'][number]

type Variant = Colour['variants'][number]

/** A price in one currency. `typed` is how somebody wrote it, and `amount` what was read there: null when it is no price. */
type SentPrice = Variant['prices'][number] & { typed?: string }
/** A size of a colour, with a price in each currency. */
export type SentVariant = Omit<Variant, 'prices'> & { prices: SentPrice[] }
/**
 * A colour with its sizes. A new one has no id yet, and is known by its key. `missing` is what the shop still needs of the
 * one that is saved. It only stands on the page.
 */
export type SentColour = Omit<Colour, 'variants' | 'pictures' | 'model'> & {
  key?: symbol
  missing?: ColourNeed[]
  variants: SentVariant[]
  pictures?: ColourPicture[]
  model: SentModel | null
}
/** `typed` is the height as somebody wrote it, as long as it is no whole number. */
export type SentModel = NonNullable<Colour['model']> & { typed?: string }
type Facts = NonNullable<Body['facts']>
/** The share of a fibre. `typed` as above. */
export type SentShare = Facts['fabric'][number] & { typed?: string }
export type SentFacts = Omit<Facts, 'fabric' | 'lining'> & { fabric: SentShare[]; lining: SentShare[] }
/** A product as its form holds it, with the version that was opened. One without an id is new. */
export type SentProduct = Pick<Body, 'texts'> & {
  colours: SentColour[]
  categories: string[]
  collections: string[]
  facts?: SentFacts
  sizeGuideId: string | null
} & ({ id: string; version: number } | { id?: undefined })

export const asking = {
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
        path: { shop: shopHere(), id },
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
      path: { shop: shopHere() },
      query: { size: 1 },
      signal: answerWithin(signal),
      throwOnError: true,
    })
    return data.mainLanguage
  },
  ...asking,
})

/** What a page sends about a product goes out one after the other. So the answer that comes last is the newest one. */
export const oneByOne = { id: 'product' }

/** Keeps what the API answered after a change. */
function keep(kept: AdminProduct, client: QueryClient) {
  const { queryKey } = productQuery(kept.id)
  // An answer from before the change may still be on its way, with what held then.
  void client.cancelQueries({ queryKey })
  const before = client.getQueryData(queryKey)
  client.setQueryData(queryKey, kept)
  // A picture that came in while this was on its way can be missing in the answer.
  if (before && !haveSamePictures(before, kept)) void client.invalidateQueries({ queryKey })
  // The list names the product too. It forgets what it showed, so that nobody sees the old name or the old word there.
  void client.resetQueries({ queryKey: ['products'] })
}

export const productSave = mutationOptions({
  mutationFn: async (product: SentProduct) => {
    const { id, texts, categories, collections, sizeGuideId } = product
    const facts = product.facts && withoutTyped(product.facts)
    // Without what only the form needs.
    const colours = product.colours.map(({ id, texts, variants, pictures, model }) => ({
      id,
      texts,
      variants: variants.map(({ id, sizeId, code, prices, forSale }) => ({
        id,
        sizeId,
        code,
        prices: prices.map(({ currency, amount }) => ({ currency, amount })),
        forSale,
      })),
      pictures: pictures?.map(({ id, texts }) => ({ id, texts })),
      model: model && { height: model.height, sizeId: model.sizeId },
    }))
    const options = { client: api, path: { shop: shopHere() }, signal: answerWithin(), throwOnError: true } as const
    const { data } = id
      ? await adminProductsSave({
          ...options,
          path: { shop: shopHere(), id },
          body: { version: product.version, texts, colours, categories, collections, facts, sizeGuideId },
        })
      : await adminProductsAdd({ ...options, body: { texts } })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => keep(kept, client),
  // Somebody else added a picture meanwhile, or took one away. The pictures of now then stand there with the reason.
  onError: async (error, { id }, _result, { client }) => {
    if (id && wrongFields(error).some(({ field }) => field.endsWith('/pictures'))) {
      await client.invalidateQueries({ queryKey: productQuery(id).queryKey })
    }
  },
  scope: oneByOne,
  networkMode: 'always',
})

const withoutTyped = (facts: SentFacts): Facts => {
  const plain = (shares: SentShare[]) => shares.map(({ fibre, percent }) => ({ fibre, percent }))
  return { ...facts, fabric: plain(facts.fabric), lining: plain(facts.lining) }
}

/**
 * "Show in the shop" and "Hide". The API keeps the version, so what is typed on the page can still be saved. "Show" sends the
 * one that was opened: it makes addresses that last, from names that somebody has seen.
 */
export const productShowOrHide = mutationOptions({
  mutationFn: async ({ product: { id, version }, show }: { product: AdminProduct; show: boolean }) => {
    const options = { client: api, path: { shop: shopHere(), id }, signal: answerWithin(), throwOnError: true } as const
    const { data } = show
      ? await adminProductsShow({ ...options, body: { version } })
      : await adminProductsHide(options)
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => keep(kept, client),
  scope: oneByOne,
  networkMode: 'always',
})
