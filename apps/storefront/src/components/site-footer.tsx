import { useLocale, useTranslations } from 'next-intl'

import { author } from '@/content/author'
import { getPathname } from '@/i18n/navigation'
import { nameOf, places, type Locale } from '@/i18n/routing'

import { CountrySwitch } from './country-switch'

export function SiteFooter({ shop }: { shop: string }) {
  const t = useTranslations('Footer')
  const locale = useLocale()
  const names = Object.fromEntries(places.map((place) => [place.locale, nameOf(place)])) as Record<Locale, string>

  return (
    <footer className="mt-section grid gap-4 border-t border-line px-gutter pt-6 pb-11 text-small text-muted">
      <p>
        {/* No `Link`: that one does nothing on the page itself, and this one empties it for the next order. */}
        <a
          href={getPathname({ shop, locale, href: '/order' })}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          {t('followOrder')}
        </a>
      </p>
      <nav aria-labelledby="countries">
        <h2 id="countries" className="font-text">
          {t('countries')}
        </h2>
        <CountrySwitch names={names} />
      </nav>
      <div className="grid gap-2">
        <p>© ZIWI</p>
        <p>{t('sample')}</p>
        <p>
          {t.rich('author', {
            name: author.name,
            link: (name) => (
              <a href={author.url} rel="author" className="underline underline-offset-4">
                {name}
              </a>
            ),
          })}
        </p>
      </div>
    </footer>
  )
}
