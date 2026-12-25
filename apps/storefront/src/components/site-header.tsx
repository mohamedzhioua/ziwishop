import { useTranslations } from 'next-intl'

import { menu } from '@/content/sample'
import { Link } from '@/i18n/navigation'

export function SiteHeader() {
  const t = useTranslations()

  return (
    <header className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-gutter py-4 text-small md:grid-cols-[1fr_auto_1fr]">
      <Link href="/" className="justify-self-start font-title text-logo md:col-start-2">
        ZIWI
      </Link>
      {/* Plain text until the pages behind the menu, search and the bag are built. */}
      <nav
        aria-label={t('Header.menu')}
        className="col-span-full row-start-2 text-muted md:col-span-1 md:col-start-1 md:row-start-1"
      >
        <ul className="flex gap-x-6">
          {menu.map((entry) => (
            <li key={entry}>{t(`Sample.menu.${entry}`)}</li>
          ))}
        </ul>
      </nav>
      <div className="flex justify-end gap-x-6 text-muted">
        <span>{t('Header.search')}</span>
        <span>{t('Header.bag', { count: 0 })}</span>
      </div>
    </header>
  )
}
