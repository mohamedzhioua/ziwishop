import { createFileRoute } from '@tanstack/react-router'
import { CustomersPage } from '../app/CustomersPage'
import { customersQuery, searchedQuery } from '../app/customersQuery'

export const Route = createFileRoute('/customers')({
  // As in `products.tsx`: the API alone judges what stands in the address. What somebody looks for never stands there.
  validateSearch: ({ page }: { page?: number }): { page?: number } => ({ page }),
  loaderDeps: ({ search: { page } }) => ({ page }),
  loader: ({ context: { queryClient }, deps }) => {
    const searched = queryClient.getQueryData(searchedQuery.queryKey) ?? null
    void queryClient.prefetchQuery(customersQuery(searched, deps.page))
  },
  component: function Customers() {
    return <CustomersPage page={Route.useSearch().page} />
  },
})
