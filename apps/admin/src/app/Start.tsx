import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { useState } from 'react'
import { firstWord } from '../lib/shop'
import { LanguageProvider } from './LanguageProvider'
import { createAppRouter } from './router'
import { shopsQuery } from './shopsQuery'
import { StartPage } from './StartPage'

/** The whole admin. */
export function Start() {
  const [queryClient] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <ShopOrNone />
    </QueryClientProvider>
  )
}

/**
 * The admin works for the shop that stands first in the address, and looks whether that one is there before it opens a page of
 * it. Any other word leads to no shop, never to another one.
 */
function ShopOrNone() {
  const word = firstWord(window.location.pathname)
  // The list is asked for again like every other one. A shop that was there once is not: an open page holds typed work.
  const shops = useQuery({ ...shopsQuery, staleTime: word === undefined ? 0 : Infinity })

  if (word !== undefined && shops.data?.some(({ address }) => address === word)) return <Pages />
  return (
    <LanguageProvider>
      <StartPage shops={shops} word={word} />
    </LanguageProvider>
  )
}

/** The pages of the shop in the address. */
function Pages() {
  const [router] = useState(() => createAppRouter())
  return <RouterProvider router={router} />
}
