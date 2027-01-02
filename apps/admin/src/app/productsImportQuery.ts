import { mutationOptions } from '@tanstack/react-query'
import {
  adminProductsFileLook,
  adminProductsFileSave,
  type ProductsImport,
  type WrongField,
} from '@ziwishop/api-client'
import { answerWithin, api, FILE_WITHIN_MS, MOST_FILE_BYTES } from '../lib/api'
import { shopHere } from '../lib/shop'
import { isBeingSaved, wrongFields } from '../lib/wrongFields'
import { productsFile } from './productsFileQuery'

/**
 * Why a file was not brought in. `faulty`: something in it is wrong. `changed`: the shop is not what it was when the file was
 * checked. `beingSaved`: one of its products is being saved elsewhere. `tooSlow`: the minute was over, and the API gave it up.
 * `lost`: no answer came.
 */
export type NotImportedReason =
  'faulty' | 'changed' | 'beingSaved' | 'busy' | 'tooBig' | 'tooManyRows' | 'tooSlow' | 'lost'
export class NotImported extends Error {
  constructor(
    readonly reason: NotImportedReason,
    readonly wrong: WrongField[] = [],
  ) {
    super(reason)
  }
}

async function send(file: File, seen?: string): Promise<ProductsImport> {
  if (file.size > MOST_FILE_BYTES) throw new NotImported('tooBig')
  const signal = answerWithin(undefined, FILE_WITHIN_MS)
  const request = { client: api, path: { shop: shopHere() }, body: file, signal }
  const { data, error, response } = await (seen === undefined
    ? adminProductsFileLook(request)
    : adminProductsFileSave({ ...request, query: { seen } }))
  if (data) return data
  const wrong = wrongFields(error)
  if (wrong.some(({ field, code }) => code === 'changed' && (field === 'seen' || field === ''))) {
    throw new NotImported('changed')
  }
  if (wrong.some(({ field, code }) => field === '' && code === 'too-long')) throw new NotImported('tooManyRows')
  if (wrong.length > 0) throw new NotImported('faulty', wrong)
  if (isBeingSaved(error)) throw new NotImported('beingSaved')
  if (signal.aborted) throw new NotImported('tooSlow')
  if (response?.status === 413) throw new NotImported('tooBig')
  throw new NotImported(response?.status === 503 ? 'busy' : 'lost')
}

/** Asks what a file would change. Nothing is saved. */
export const productsLook = mutationOptions({
  mutationKey: productsFile,
  mutationFn: (file: File) => send(file),
  networkMode: 'always',
})

/** Saves a file that was checked. `seen` says what somebody was shown: when that is not so any more, nothing is saved. */
export const productsSave = mutationOptions({
  mutationKey: productsFile,
  mutationFn: ({ file, seen }: { file: File; seen: string }) => send(file, seen),
  // Also when no answer came: it may be saved all the same. A file touches nearly every list.
  onSettled: (_found, _error, _sent, _result, { client }) => client.invalidateQueries(),
  networkMode: 'always',
})
