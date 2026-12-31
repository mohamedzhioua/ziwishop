import type { Country } from '@ziwishop/api-client'
import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '../app/HomePage'
import { countries, numbersQuery, tasksQuery } from '../app/homeQuery'

export const Route = createFileRoute('/')({
  // As in `products.tsx`: the API alone judges what stands in the address.
  validateSearch: ({ country }: { country?: Country }): { country?: Country } => ({ country }),
  loaderDeps: ({ search: { country } }) => ({ country }),
  loader: ({ context: { queryClient }, deps: { country = countries[0] } }) => {
    void queryClient.prefetchQuery(tasksQuery)
    void queryClient.prefetchQuery(numbersQuery(country))
  },
  component: function Home() {
    return <HomePage country={Route.useSearch().country} />
  },
})
