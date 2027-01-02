import { mutationOptions, queryOptions } from '@tanstack/react-query'
import {
  adminSizeGuidesAdd,
  adminSizeGuidesList,
  adminSizeGuidesSave,
  type AdminSizeGuidesAddData,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'

type Body = AdminSizeGuidesAddData['body']
type Measure = Body['measures'][number]

/** One number of the table. `typed` is what somebody wrote, and `millimetres` what was read there. */
export type SentCell = Measure['measurements'][number] & { typed?: string }
/** A measure with its number in each size of the guide. A new one has no id yet, and is known by its key. */
export type SentMeasure = Omit<Measure, 'measurements'> & { key?: symbol; measurements: SentCell[] }
/** A guide as its form holds it, with the version that was opened. One without an id is new. */
export type SentSizeGuide = Pick<Body, 'texts'> & { measures: SentMeasure[] } & (
    { id: string; version: number } | { id?: undefined }
  )

/** All size guides, each with its whole table, the newest first. */
export const sizeGuidesQuery = queryOptions({
  queryKey: ['size-guides'],
  queryFn: async ({ signal }) => {
    const { data } = await adminSizeGuidesList({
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

const { queryKey } = sizeGuidesQuery

export const sizeGuideSave = mutationOptions({
  mutationFn: async (guide: SentSizeGuide) => {
    const { id, texts } = guide
    // Without what only the form needs.
    const measures = guide.measures.map(({ id, texts, measurements }) => ({
      id,
      texts,
      measurements: measurements.map(({ sizeId, millimetres }) => ({ sizeId, millimetres })),
    }))
    const options = { client: api, path: { shop: shopHere() }, signal: answerWithin(), throwOnError: true } as const
    const { data } = id
      ? await adminSizeGuidesSave({
          ...options,
          path: { shop: shopHere(), id },
          body: { version: guide.version, texts, measures },
        })
      : await adminSizeGuidesAdd({ ...options, body: { texts, measures } })
    return data
  },
  onSuccess: (kept, _sent, _result, { client }) => {
    // An answer from before the save may still be on its way, with the old table.
    void client.cancelQueries({ queryKey })
    client.setQueryData(queryKey, (list) => {
      const at = list?.sizeGuides.findIndex(({ id }) => id === kept.id) ?? -1
      return list && { ...list, sizeGuides: at < 0 ? [kept, ...list.sizeGuides] : list.sizeGuides.with(at, kept) }
    })
  },
  networkMode: 'always',
})
