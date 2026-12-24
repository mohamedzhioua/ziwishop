import { createRootRoute, Outlet } from "@tanstack/react-router";
import { Shell } from "../app/Shell";

export const Route = createRootRoute({
  component: () => (
    <Shell>
      <Outlet />
    </Shell>
  ),
  notFoundComponent: () => (
    <h1 className="text-xl font-semibold">Page not found</h1>
  ),
});
