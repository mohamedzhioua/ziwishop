import { createFileRoute } from '@tanstack/react-router'
import { OrdersPage } from '../app/OrdersPage'
import { ordersQuery, type AskedOrders } from '../app/ordersQuery'

export const Route = createFileRoute('/orders')({
  // As in `products.tsx`: the API alone judges what stands in the address.
  validateSearch: ({ tab, page, variant, number, mail }: AskedOrders): AskedOrders => ({
    ...{ tab, page, variant, number, mail },
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(ordersQuery(deps))
  },
  component: function Orders() {
    return <OrdersPage asked={Route.useSearch()} />
  },
})
