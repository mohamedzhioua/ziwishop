import { Link } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { menu } from "./menu";

/** The frame around every page: the top bar, the side menu and the page itself. */
export function Shell({ children }: { children: ReactNode }) {
  // Only matters on a phone: from the `md` width up the menu is always shown.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="flex min-h-dvh flex-col"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !menuOpen) return;
        setMenuOpen(false);
        menuButton.current?.focus();
      }}
    >
      <a
        href="#content"
        className="sr-only bg-panel focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:px-3 focus:py-2"
      >
        Skip to the page
      </a>

      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-panel px-4 py-3">
        <button
          ref={menuButton}
          type="button"
          aria-expanded={menuOpen}
          aria-controls="menu"
          onClick={() => setMenuOpen(!menuOpen)}
          className="min-h-11 rounded border border-line px-3 text-sm font-medium md:hidden"
        >
          Menu
        </button>
        <span className="font-semibold">ZIWI admin</span>
        <p className="w-full text-sm text-waiting md:ms-auto md:w-auto">
          No sign-in yet. Do not put this admin on the internet.
        </p>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          id="menu"
          aria-label="Main"
          className={`${menuOpen ? "block" : "hidden"} border-b border-line bg-panel p-2 md:block md:w-52 md:shrink-0 md:border-e md:border-b-0`}
        >
          <ul>
            {menu.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center rounded px-3 text-sm hover:bg-page aria-[current=page]:bg-page aria-[current=page]:font-semibold md:min-h-9"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <main id="content" tabIndex={-1} className="min-w-0 flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
