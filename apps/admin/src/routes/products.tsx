import { createFileRoute } from '@tanstack/react-router'
import { ProductsPage } from '../app/ProductsPage'
import { productsQuery } from '../app/productsQuery'

export const Route = createFileRoute('/products')({
  // The page of the list stands in the address. The router reads it, and the API alone judges it: the list says what is wrong. Dropping a wrong value here would not work: the router keeps what is left out.
  validateSearch: ({ page }: { page?: number }): { page?: number } => ({ page }),
  loaderDeps: ({ search: { page = 1 } }) => ({ page }),
  // Begins to ask before the page is drawn. The page itself says that it waits, or that it failed.
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(productsQuery(deps.page))
  },
  component: function Products() {
    const { page = 1 } = Route.useSearch()
    return <ProductsPage page={page} />
  },
})
