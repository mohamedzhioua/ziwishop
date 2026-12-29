import { createFileRoute } from '@tanstack/react-router'
import { NewSizeGuidePage } from '../app/SizeGuidePage'
import { sizeGuidesQuery } from '../app/sizeGuidesQuery'
import { sizesQuery } from '../app/sizesQuery'

export const Route = createFileRoute('/content_/size-guides_/new')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(sizeGuidesQuery)
    void context.queryClient.prefetchQuery(sizesQuery)
  },
  component: NewSizeGuidePage,
})
