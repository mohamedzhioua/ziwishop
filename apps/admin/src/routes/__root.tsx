import { createRootRoute, Outlet } from '@tanstack/react-router'
import { Shell } from '../app/Shell'
import { UnknownPage } from '../app/UnknownPage'

export const Route = createRootRoute({
  component: () => (
    <Shell>
      <Outlet />
    </Shell>
  ),
  notFoundComponent: UnknownPage,
})
