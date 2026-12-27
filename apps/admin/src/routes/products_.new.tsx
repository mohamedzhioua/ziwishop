import { createFileRoute } from '@tanstack/react-router'
import { NewProductPage } from '../app/ProductPage'
import { mainLanguageQuery } from '../app/productQuery'

export const Route = createFileRoute('/products_/new')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(mainLanguageQuery)
  },
  component: NewProductPage,
})
