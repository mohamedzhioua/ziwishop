import { createFileRoute } from '@tanstack/react-router'
import { SizeGuidesPage } from '../app/SizeGuidesPage'
import { sizeGuidesQuery } from '../app/sizeGuidesQuery'

export const Route = createFileRoute('/content_/size-guides')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(sizeGuidesQuery)
  },
  component: SizeGuidesPage,
})
