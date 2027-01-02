'use client'

import { startOf } from '@/i18n/navigation'
import { languages, placeOf, type Locale } from '@/i18n/routing'

interface CountryLink {
  locale: Locale
  href: string
  /** The country and the language, as they call themselves. */
  name: string
  className?: string
}

/**
 * The way into every country in every language. Each is a real address, so it works without a script too. A click also tells
 * `proxy.ts` where the address of this shop alone shall lead from now on.
 */
export function CountryList({ shop, links, current }: { shop: string; links: CountryLink[]; current?: Locale }) {
  return (
    <ul className="grid gap-x-10 sm:grid-flow-col sm:grid-rows-3 sm:justify-start">
      {links.map(({ locale, href, name, className = '' }) => {
        const { language } = placeOf(locale)
        return (
          <li key={locale}>
            <a
              href={href}
              lang={language}
              dir={languages[language].dir}
              aria-current={locale === current ? 'true' : undefined}
              onClick={() => navigator.sendBeacon(`${startOf(shop)}?country=${locale}`)}
              className={`inline-flex min-h-11 items-center hover:underline aria-[current]:text-ink aria-[current]:underline ${className}`}
            >
              {name}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
