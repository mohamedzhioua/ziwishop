import { menu, type MenuItem } from "./menu";

/** A page that is in the menu but not built yet. */
export function PlannedPage({ path }: { path: MenuItem["path"] }) {
  const item = menu.find((entry) => entry.path === path);
  if (!item) return null;

  return (
    <>
      <h1 className="text-xl font-semibold">{item.label}</h1>
      <p className="mt-2 text-ink-soft">
        This page is built in step {item.step}.
      </p>
    </>
  );
}
