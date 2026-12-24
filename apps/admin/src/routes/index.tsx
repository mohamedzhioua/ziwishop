import { createFileRoute } from "@tanstack/react-router";
import { ApiStatus } from "../app/ApiStatus";

export const Route = createFileRoute("/")({
  component: () => (
    <>
      <h1 className="text-xl font-semibold">Home</h1>
      <ApiStatus />
    </>
  ),
});
