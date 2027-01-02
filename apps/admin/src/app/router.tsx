import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserHistory, createRouter, type RouterHistory } from '@tanstack/react-router'
import { firstWord, openShop } from '../lib/shop'
import { routeTree } from '../routeTree.gen'
import { LanguageProvider } from './LanguageProvider'

/**
 * The pages of one shop: the languages, the routes and the query cache. The shop is the first word of the address, and every link
 * gets it in front. `Start.tsx` has looked before whether it is there. A test passes its own history.
 */
export function createAppRouter(history: RouterHistory = createBrowserHistory()) {
  const queryClient = new QueryClient()
  const shop = openShop(firstWord(history.location.pathname))

  return createRouter({
    routeTree,
    basepath: shop,
    context: { queryClient },
    // The query cache alone decides how fresh an answer is.
    defaultPreloadStaleTime: 0,
    history,
    Wrap: ({ children }) => (
      <LanguageProvider shop={shop}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </LanguageProvider>
    ),
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
