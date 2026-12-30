import { useTranslations } from 'next-intl'

import { author } from '@/content/author'
import { nameOf, places, type Locale } from '@/i18n/routing'

import { CountrySwitch } from './country-switch'

export function SiteFooter() {
  const t = useTranslations('Footer')
  const names = Object.fromEntries(places.map((place) => [place.locale, nameOf(place)])) as Record<Locale, string>

  return (
    <footer className="mt-section grid gap-4 border-t border-line px-gutter pt-6 pb-11 text-small text-muted">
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
