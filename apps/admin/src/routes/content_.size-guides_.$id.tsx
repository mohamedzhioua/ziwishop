import { createFileRoute } from '@tanstack/react-router'
import { SizeGuidePage } from '../app/SizeGuidePage'
import { sizeGuidesQuery } from '../app/sizeGuidesQuery'
import { sizesQuery } from '../app/sizesQuery'

export const Route = createFileRoute('/content_/size-guides_/$id')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(sizeGuidesQuery)
    void context.queryClient.prefetchQuery(sizesQuery)
  },
  component: function SizeGuide() {
    const { id } = Route.useParams()
    // The key: what was typed for one guide never goes to another one.
    return <SizeGuidePage key={id} id={id} />
  },
})
