import { createFileRoute } from '@tanstack/react-router'
import { collectionsQuery } from '../app/collectionsQuery'
import { CollectionPage } from '../app/CollectionPage'

export const Route = createFileRoute('/content_/collections_/$id')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(collectionsQuery)
  },
  component: function Collection() {
    const { id } = Route.useParams()
    // The key: what was typed for one collection never goes to another one.
    return <CollectionPage key={id} id={id} />
  },
})
