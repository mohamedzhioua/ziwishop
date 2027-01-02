import { mutationOptions, type QueryClient } from '@tanstack/react-query'
import { adminPicturesAdd, adminPicturesTakeAway, type ColourPicture, type ProblemDetails } from '@ziwishop/api-client'
import { answerWithin, api, FILE_WITHIN_MS, MOST_FILE_BYTES } from '../lib/api'
import { shopHere } from '../lib/shop'
import { isBeingSaved, wrongFields } from '../lib/wrongFields'
import { languages, type Language } from './languages'
import { oneByOne, productQuery } from './productQuery'

/** The address of the smallest file of a picture. */
export const smallPicture = (id: string) =>
  api.buildUrl({ url: '/api/admin/{shop}/pictures/{id}/{width}.webp', path: { shop: shopHere(), id, width: 400 } })

/** Why a file did not become a picture. `lost`: no answer came, so nobody knows whether it did. */
export type NotAddedReason = 'not-a-picture' | 'too-small' | 'too-large' | 'too-big' | 'busy' | 'beingSaved' | 'lost'
export class NotAdded extends Error {
  constructor(readonly reason: NotAddedReason) {
    super(reason)
  }
}

function reasonOf(error: ProblemDetails, status?: number): NotAddedReason {
  if (status === 413) return 'too-big'
  if (status === 415) return 'not-a-picture'
  if (isBeingSaved(error)) return 'beingSaved'
  // Too many wait for the API already. It made nothing of this one.
  if (status === 503) return 'busy'
  const code = wrongFields(error)[0]?.code
  return code === 'not-a-picture' || code === 'too-small' || code === 'too-large' ? code : 'lost'
}

/** Changes the pictures of each colour in what the page knows of its product. Then it asks for the whole of it again. */
function changeKept(
  client: QueryClient,
  productId: string,
  change: (pictures: ColourPicture[], colourId: string) => ColourPicture[],
) {
  const { queryKey } = productQuery(productId)
  // An answer from before may still be on its way, with the pictures of then.
  void client.cancelQueries({ queryKey })
  client.setQueryData(
    queryKey,
    (product) =>
      product && {
        ...product,
        colours: product.colours.map((colour) => ({ ...colour, pictures: change(colour.pictures, colour.id) })),
      },
  )
}

/**
 * Asks for the product again, once a picture came or went. The list names the product too: it forgets what it showed, so that
 * nobody sees there the word that held before.
 */
function askAgain(client: QueryClient, productId: string) {
  void client.resetQueries({ queryKey: ['products'] })
  return client.invalidateQueries({ queryKey: productQuery(productId).queryKey })
}

const noTexts = (Object.keys(languages) as Language[]).map((language) => ({ language, text: null }))

/** What the files of a product, or of one colour, are called while they are on their way, and until the next ones go. */
export const sentFiles = (productId: string, ...colourId: string[]) => ['pictures', productId, ...colourId]

/** Sends one file. Several stand in line and go one after the other, because the API makes one picture at a time. */
export const pictureSend = (productId: string, colourId: string) =>
  mutationOptions({
    mutationKey: sentFiles(productId, colourId),
    mutationFn: async (file: File) => {
      if (file.size > MOST_FILE_BYTES) throw new NotAdded('too-big')
      const { data, error, response } = await adminPicturesAdd({
        client: api,
        path: { shop: shopHere(), id: colourId },
        body: file,
        // The API reads the bytes. A file of a kind that it does not take has to say so all the same.
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        signal: answerWithin(undefined, FILE_WITHIN_MS),
      })
      if (!data) throw new NotAdded(reasonOf(error, response?.status))
      return data
    },
    onSuccess: (picture, _file, _result, { client }) =>
      changeKept(client, productId, (pictures, id) =>
        id === colourId ? [...pictures, { ...picture, texts: noTexts }] : pictures,
      ),
    // Also when no answer came. Then the picture that did arrive stands there together with the reason.
    onSettled: (_picture, _error, _file, _result, { client }) => askAgain(client, productId),
    networkMode: 'always',
    scope: { id: 'pictures' },
    // The page says how it went until somebody sends the next ones, or leaves.
    gcTime: Infinity,
  })

/** Forgets how it went with the files before. As long as one of them is on its way, they are still counted. */
export function forgetAnswered(client: QueryClient, productId: string, colourId: string) {
  const files = client.getMutationCache().findAll({ mutationKey: sentFiles(productId, colourId) })
  if (files.some(({ state }) => state.status === 'pending')) return
  for (const file of files) client.getMutationCache().remove(file)
}

/** Whoever left the page sends nothing more. Only the one that is on its way still arrives. */
export function sendNoMore(client: QueryClient, productId: string) {
  const files = client.getMutationCache().findAll({ mutationKey: sentFiles(productId) })
  for (const file of files) {
    if (file.state.status !== 'pending' || file.state.isPaused) client.getMutationCache().remove(file)
  }
}

/** Takes a picture away for good. One that is gone already counts as well: the first try did arrive. */
export const pictureTakeAway = (productId: string) =>
  mutationOptions({
    mutationFn: async (id: string) => {
      const { error, response } = await adminPicturesTakeAway({
        client: api,
        path: { shop: shopHere(), id },
        signal: answerWithin(),
      })
      if (error && response?.status !== 404) throw new Error('This picture may still be there.', { cause: error })
    },
    onSuccess: (_answer, id, _result, { client }) =>
      changeKept(client, productId, (pictures) => pictures.filter((picture) => picture.id !== id)),
    onSettled: (_answer, _error, _id, _result, { client }) => askAgain(client, productId),
    networkMode: 'always',
    scope: oneByOne,
  })
