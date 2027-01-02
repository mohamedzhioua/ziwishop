import { keepPreviousData, mutationOptions, queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  adminStockChange,
  adminStockHistory,
  adminStockSetLowLevels,
  type AdminStockChangeData,
  type StockLine,
} from '@ziwishop/api-client'
import { answerWithin, api } from '../lib/api'
import { shopHere } from '../lib/shop'
import { piecesFrom } from '../lib/pieces'
import { asking, oneByOne, productQuery } from './productQuery'

/** What happened, as its form holds it: one reason, and a line for each variant that has a number. */
export interface StockChange {
  reason?: AdminStockChangeData['body']['reason']
  /** `typed` is the number as somebody wrote it, and `seen` how many pieces stood on the screen then. */
  lines: { variantId: string; typed: string; seen: number }[]
}

/** The low levels that somebody typed, as their form holds them. `seen` is the one that stood there before. */
export interface LowLevelsChange {
  lines: { variantId: string; typed: string; seen: number }[]
}

/**
 * What of it a save sends. No piece received or damaged is nothing that happened: a delivery note says 0 for a size that did
 * not come. A count of 0 does say something.
 */
export const linesToSend = ({ reason, lines }: StockChange) =>
  reason === 'counted' ? lines : lines.filter(({ typed }) => piecesFrom(typed) !== 0)

/** Puts the stock lines of an answer into what is known of their product. */
function keep(productId: string, lines: StockLine[], client: QueryClient) {
  const now = new Map(lines.map((line) => [line.variantId, line]))
  client.setQueryData(
    productQuery(productId).queryKey,
    (product) => product && { ...product, stock: product.stock.map((line) => now.get(line.variantId) ?? line) },
  )
}

/** Also when it was refused or no answer came: then the numbers of now stand there together with the reason. */
async function askAgain(productId: string, client: QueryClient) {
  // The list of low stock forgets what it showed, so that nobody sees an old number there.
  void client.resetQueries({ queryKey: ['products', 'low-stock'] })
  await client.invalidateQueries({ queryKey: productQuery(productId).queryKey })
}

export const stockSave = (productId: string) =>
  mutationOptions({
    mutationFn: async (change: StockChange) => {
      const { data } = await adminStockChange({
        client: api,
        path: { shop: shopHere() },
        // Only a count is compared with what was seen.
        body: {
          reason: change.reason!,
          lines: linesToSend(change).map(({ variantId, typed, seen }) => ({
            variantId,
            pieces: piecesFrom(typed),
            seen,
          })),
        },
        signal: answerWithin(),
        throwOnError: true,
      })
      return data
    },
    onSuccess: ({ lines }, _sent, _result, { client }) => keep(productId, lines, client),
    onSettled: async (_kept, _error, _sent, _result, { client }) => {
      void client.resetQueries({ queryKey: ['stock-history'] })
      await askAgain(productId, client)
    },
    networkMode: 'always',
    scope: oneByOne,
  })

export const lowLevelsSave = (productId: string) =>
  mutationOptions({
    mutationFn: async ({ lines }: LowLevelsChange) => {
      const { data } = await adminStockSetLowLevels({
        client: api,
        path: { shop: shopHere() },
        body: { lines: lines.map(({ variantId, typed, seen }) => ({ variantId, lowLevel: piecesFrom(typed), seen })) },
        signal: answerWithin(),
        throwOnError: true,
      })
      return data
    },
    onSuccess: ({ lines }, _sent, _result, { client }) => keep(productId, lines, client),
    onSettled: (_kept, _error, _sent, _result, { client }) => askAgain(productId, client),
    networkMode: 'always',
    scope: oneByOne,
  })

/** One page of what happened to a variant. While the next page is on its way, the one before stays on the screen. */
export const historyQuery = (variantId: string, page: number) =>
  queryOptions({
    queryKey: ['stock-history', variantId, page],
    queryFn: async ({ signal }) => {
      const { data } = await adminStockHistory({
        client: api,
        path: { shop: shopHere(), variantId },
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
