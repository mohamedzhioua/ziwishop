import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '../app/SettingsPage'
import { settingsQuery } from '../app/settingsQuery'

export const Route = createFileRoute('/settings')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(settingsQuery)
  },
  component: SettingsPage,
})
