import { createFileRoute } from '@tanstack/react-router'
import { BarPage } from '../app/BarPage'
import { barQuery } from '../app/barQuery'

export const Route = createFileRoute('/content_/bar')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(barQuery)
  },
  component: BarPage,
})
