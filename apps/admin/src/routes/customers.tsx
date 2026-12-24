import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "../app/PlannedPage";

export const Route = createFileRoute("/customers")({
  component: () => <PlannedPage path="/customers" />,
});
