import { createFileRoute } from '@tanstack/react-router'
import { ContentPage } from '../app/ContentPage'

export const Route = createFileRoute('/content')({
  component: ContentPage,
})
