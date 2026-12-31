import { createFileRoute } from '@tanstack/react-router'
import { OrderPage } from '../app/OrderPage'
import { orderQuery } from '../app/orderQuery'

export const Route = createFileRoute('/orders_/$id')({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(orderQuery(params.id))
  },
  component: function Order() {
    const { id } = Route.useParams()
    // The key: what was said of one order never stands beside another one.
    return <OrderPage key={id} id={id} />
  },
})
