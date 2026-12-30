import { createFileRoute } from '@tanstack/react-router'
import { collectionsQuery } from '../app/collectionsQuery'
import { NewCollectionPage } from '../app/CollectionPage'

export const Route = createFileRoute('/content_/collections_/new')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(collectionsQuery)
  },
  component: NewCollectionPage,
})
