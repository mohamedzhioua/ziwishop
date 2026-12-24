import { createFileRoute } from "@tanstack/react-router";
import { PlannedPage } from "../app/PlannedPage";

export const Route = createFileRoute("/reports")({
  component: () => <PlannedPage path="/reports" />,
});
