import Link from "next/link";

import { menu } from "@/content/sample";

export function SiteHeader() {
  return (
    <header className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-gutter py-4 text-small md:grid-cols-[1fr_auto_1fr]">
      <Link
        href="/"
        className="justify-self-start font-title text-logo md:col-start-2"
      >
        ZIWI
      </Link>
      <nav
        aria-label="Main menu"
        className="col-span-full row-start-2 md:col-span-1 md:col-start-1 md:row-start-1"
      >
        <ul className="flex gap-x-6">
          {menu.map(({ label, href }) => (
            <li key={label} className="text-muted">
              {href ? (
                <Link href={href} className="text-ink hover:underline">
                  {label}
                </Link>
              ) : (
                label
              )}
            </li>
          ))}
        </ul>
      </nav>
      {/* Plain text until search and the bag are built. */}
      <div className="flex justify-end gap-x-6 text-muted">
        <span>Search</span>
        <span>Bag (0)</span>
      </div>
    </header>
  );
}
