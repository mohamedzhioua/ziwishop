import { createFileRoute } from '@tanstack/react-router'
import { categoriesQuery } from '../app/categoriesQuery'
import { collectionsQuery } from '../app/collectionsQuery'
import { factsQuery } from '../app/factsQuery'
import { ProductPage } from '../app/ProductPage'
import { productQuery } from '../app/productQuery'
import { sizeGuidesQuery } from '../app/sizeGuidesQuery'
import { sizesQuery } from '../app/sizesQuery'

export const Route = createFileRoute('/products_/$id')({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(productQuery(params.id))
    void context.queryClient.prefetchQuery(sizesQuery)
    void context.queryClient.prefetchQuery(categoriesQuery)
    void context.queryClient.prefetchQuery(collectionsQuery)
    void context.queryClient.prefetchQuery(factsQuery)
    void context.queryClient.prefetchQuery(sizeGuidesQuery)
  },
  component: function Product() {
    const { id } = Route.useParams()
    // The key: what was typed for one product never goes to another one.
    return <ProductPage key={id} id={id} />
  },
})
