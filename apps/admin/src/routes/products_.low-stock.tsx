import { createFileRoute } from '@tanstack/react-router'
import { LowStockPage } from '../app/LowStockPage'
import { lowStockQuery } from '../app/lowStockQuery'

export const Route = createFileRoute('/products_/low-stock')({
  // As in `products.tsx`: the API alone judges the page in the address.
  validateSearch: ({ page }: { page?: number }): { page?: number } => ({ page }),
  loaderDeps: ({ search: { page = 1 } }) => ({ page }),
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(lowStockQuery(deps.page))
  },
  component: function LowStock() {
    const { page = 1 } = Route.useSearch()
    return <LowStockPage page={page} />
  },
})
