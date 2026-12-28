import { createFileRoute } from '@tanstack/react-router'
import { categoriesQuery } from '../app/categoriesQuery'
import { NewCategoryPage } from '../app/CategoryPage'

export const Route = createFileRoute('/content_/categories_/new')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(categoriesQuery)
  },
  component: NewCategoryPage,
})
