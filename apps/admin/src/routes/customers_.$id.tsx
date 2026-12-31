import { createFileRoute } from '@tanstack/react-router'
import { CustomerPage } from '../app/CustomerPage'
import { customerQuery } from '../app/customersQuery'

export const Route = createFileRoute('/customers_/$id')({
  validateSearch: ({ page }: { page?: number }): { page?: number } => ({ page }),
  loaderDeps: ({ search: { page } }) => ({ page }),
  loader: ({ context: { queryClient }, params, deps }) => {
    void queryClient.prefetchQuery(customerQuery(params.id))
    void queryClient.prefetchQuery(customerQuery(params.id, deps.page))
  },
  component: function OneCustomer() {
    const { id } = Route.useParams()
    // The key: what is known of one customer never stands beside another one.
    return <CustomerPage key={id} id={id} page={Route.useSearch().page} />
  },
})
