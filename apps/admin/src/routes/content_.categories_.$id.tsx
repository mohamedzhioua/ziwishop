import { createFileRoute } from '@tanstack/react-router'
import { categoriesQuery } from '../app/categoriesQuery'
import { CategoryPage } from '../app/CategoryPage'

export const Route = createFileRoute('/content_/categories_/$id')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(categoriesQuery)
  },
  component: function Category() {
    const { id } = Route.useParams()
    // The key: what was typed for one category never goes to another one.
    return <CategoryPage key={id} id={id} />
  },
})
