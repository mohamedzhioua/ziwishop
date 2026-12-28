import { Link } from '@tanstack/react-router'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { LanguageSwitch } from './LanguageSwitch'
import { menu } from './menu'

/** The frame around every page: the top bar, the side menu and the page itself. */
export function Shell({ children }: { children: ReactNode }) {
  // Only matters on a phone: from the `md` width up the menu is always shown.
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const t = useTranslations()

  /** Its links are hidden then, so the keyboard goes back to its button. */
  function closeMenu() {
    if (!menuOpen) return
    setMenuOpen(false)
    menuButton.current?.focus()
  }

  return (
    <div
      className="flex min-h-dvh flex-col"
      onKeyDown={(event) => {
        if (event.key === 'Escape') closeMenu()
      }}
    >
      <a
        href="#content"
        className="sr-only bg-panel focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:px-3 focus:py-2"
      >
        {t('Shell.skip')}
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
          {t('Shell.openMenu')}
        </button>
        <span className="me-auto font-semibold">{t('Shell.title')}</span>
        <p className="order-last w-full text-sm text-waiting md:order-none md:w-auto">{t('Shell.warning')}</p>
        <LanguageSwitch />
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          id="menu"
          aria-label={t('Shell.menu')}
          className={`${menuOpen ? 'block' : 'hidden'} border-b border-line bg-panel p-2 md:block md:w-52 md:shrink-0 md:border-e md:border-b-0`}
        >
          <ul>
            {menu.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  onClick={closeMenu}
                  className="flex min-h-11 items-center rounded px-3 text-sm hover:bg-page aria-[current=page]:bg-page aria-[current=page]:font-semibold md:min-h-9"
                >
                  {t(`Menu.${item.name}`)}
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
  )
}
