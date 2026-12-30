import { createFileRoute } from '@tanstack/react-router'
import { collectionsQuery } from '../app/collectionsQuery'
import { CollectionsPage } from '../app/CollectionsPage'

export const Route = createFileRoute('/content_/collections')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(collectionsQuery)
  },
  component: CollectionsPage,
})
