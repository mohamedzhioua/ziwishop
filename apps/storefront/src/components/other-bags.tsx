'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { useHere } from '@/i18n/here'
import { getPathname } from '@/i18n/navigation'
import { placeOf, places, type Locale } from '@/i18n/routing'
import { bagsIn } from '@/lib/bag'

import { CountryList } from './country-list'

/**
 * Whoever changes the country has the bag of that country. This says that the pieces chosen before are not lost, and leads to
 * them. It names no other shop.
 */
export function OtherBags({ names }: { names: Record<Locale, string> }) {
  const t = useTranslations('Bag')
  const { shop, locale: here } = useHere()
  const [others, setOthers] = useState<Locale[]>([])

  useEffect(() => {
    const { country, language } = placeOf(here)
    const inOtherCountries = places.filter((place) => place.country !== country && place.language === language)
    void bagsIn(
      shop,
      inOtherCountries.map(({ locale }) => locale),
    ).then(setOthers)
  }, [shop, here])
  if (others.length === 0) return

  return (
    <nav aria-labelledby="other-bags" className="mt-8 px-gutter text-muted">
      <h2 id="other-bags" className="font-text text-body">
        {t('otherBags')}
      </h2>
      <CountryList
        shop={shop}
        links={others.map((locale) => ({
          locale,
          href: getPathname({ shop, locale, href: '/bag' }),
          name: names[locale],
          className: 'text-ink underline underline-offset-4',
        }))}
      />
    </nav>
  )
}
