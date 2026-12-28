import { keepPreviousData, mutationOptions, queryOptions } from '@tanstack/react-query'
import { adminStockChange, adminStockHistory, type AdminStockChangeData } from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { piecesFrom } from '../lib/pieces'
import { asking, oneByOne, productQuery } from './productQuery'

/** What happened, as its form holds it: one reason, and a line for each variant that has a number. */
export interface StockChange {
  reason?: AdminStockChangeData['body']['reason']
  /** `typed` is the number as somebody wrote it, and `seen` how many pieces stood on the screen then. */
  lines: { variantId: string; typed: string; seen: number }[]
}

export const stockSave = (productId: string) => {
  const { queryKey } = productQuery(productId)
  return mutationOptions({
    mutationFn: async ({ reason, lines }: StockChange) => {
      const { data } = await adminStockChange({
        client: api,
        // Only a count is compared with what was seen.
        body: {
          reason: reason!,
          lines: lines.map(({ variantId, typed, seen }) => ({ variantId, pieces: piecesFrom(typed), seen })),
        },
        signal: answerWithin(),
        throwOnError: true,
      })
      return data
    },
    onSuccess: ({ lines }, _sent, _result, { client }) => {
      const now = new Map(lines.map((line) => [line.variantId, line]))
      client.setQueryData(
        queryKey,
        (product) => product && { ...product, stock: product.stock.map((line) => now.get(line.variantId) ?? line) },
      )
    },
    // Also when it was refused or no answer came. Then the numbers of now stand there together with the reason.
    onSettled: async (_kept, _error, _sent, _result, { client }) => {
      void client.resetQueries({ queryKey: ['stock-history'] })
      await client.invalidateQueries({ queryKey })
    },
    networkMode: 'always',
    scope: oneByOne,
  })
}

/** One page of what happened to a variant. While the next page is on its way, the one before stays on the screen. */
export const historyQuery = (variantId: string, page: number) =>
  queryOptions({
    queryKey: ['stock-history', variantId, page],
    queryFn: async ({ signal }) => {
      const { data } = await adminStockHistory({
        client: api,
        path: { variantId },
        // So many lines stand on a phone at once.
        query: { page, size: 10 },
        signal: answerWithin(signal),
        throwOnError: true,
      })
      return data
    },
    placeholderData: keepPreviousData,
    ...asking,
  })
