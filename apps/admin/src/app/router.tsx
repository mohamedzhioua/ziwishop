import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { routeTree } from "../routeTree.gen";

/** The whole app: routes and the query cache. A test passes its own history. */
export function createAppRouter(history?: RouterHistory) {
  const queryClient = new QueryClient();

  return createRouter({
    routeTree,
    ...(history ? { history } : {}),
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
