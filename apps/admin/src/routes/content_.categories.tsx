import { createFileRoute } from '@tanstack/react-router'
import { categoriesQuery } from '../app/categoriesQuery'
import { CategoriesPage } from '../app/CategoriesPage'

export const Route = createFileRoute('/content_/categories')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(categoriesQuery)
  },
  component: CategoriesPage,
})
