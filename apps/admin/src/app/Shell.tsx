import { useIsMutating } from '@tanstack/react-query'
import { Link, useBlocker } from '@tanstack/react-router'
import { useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { AllShops } from './AllShops'
import { menu } from './menu'
import { productsFile } from './productsFileQuery'
import { ShopName } from './ShopName'
import { TopBar } from './TopBar'

/** Another page of the same shop leaves a file on its way alone. */
const nobodyIsHeldBack = () => false

/** The frame around every page: the top bar, the side menu and the page itself. */
export function Shell({ children }: { children: ReactNode }) {
  // Only matters on a phone: from the `md` width up the menu is always shown.
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const t = useTranslations()
  // A new load cuts the file off, also on the way to another shop, and from whatever page. So the browser asks in its own words.
  const filesOnTheWay = useIsMutating({ mutationKey: productsFile })
  useBlocker({ shouldBlockFn: nobodyIsHeldBack, disabled: filesOnTheWay === 0 })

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

      <TopBar>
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
        <ShopName className="md:hidden" />
      </TopBar>

      <div className="flex flex-1 flex-col md:flex-row">
        <div
          id="menu"
          className={`${menuOpen ? 'block' : 'hidden'} border-b border-line bg-panel p-2 md:block md:w-52 md:shrink-0 md:border-e md:border-b-0`}
        >
          <div className="px-3 md:mb-2 md:border-b md:border-line md:pb-1">
            <ShopName className="hidden md:block" />
            <AllShops className="flex min-h-11 w-fit items-center text-sm underline underline-offset-4 md:min-h-9" />
          </div>
          <nav aria-label={t('Shell.menu')}>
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
        </div>

        <main id="content" tabIndex={-1} className="min-w-0 flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
