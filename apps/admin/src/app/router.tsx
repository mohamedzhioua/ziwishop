import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, type RouterHistory } from '@tanstack/react-router'
import { routeTree } from '../routeTree.gen'
import { LanguageProvider } from './LanguageProvider'

/** The whole app: the languages, the routes and the query cache. A test passes its own history. */
export function createAppRouter(history?: RouterHistory) {
  const queryClient = new QueryClient()

  return createRouter({
    routeTree,
    context: { queryClient },
    // The query cache alone decides how fresh an answer is.
    defaultPreloadStaleTime: 0,
    ...(history ? { history } : {}),
    Wrap: ({ children }) => (
      <LanguageProvider>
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
