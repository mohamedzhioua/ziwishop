import { createFileRoute } from '@tanstack/react-router'
import { SizesPage } from '../app/SizesPage'
import { sizesQuery } from '../app/sizesQuery'

// The `_` in the name of this file: the page stands in place of the list of products, not inside it.
export const Route = createFileRoute('/products_/sizes')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(sizesQuery)
  },
  component: SizesPage,
})
