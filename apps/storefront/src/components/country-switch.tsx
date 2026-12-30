'use client'

import { useLocale } from 'next-intl'
import { useParams } from 'next/navigation'

import { getPathname, usePathname } from '@/i18n/navigation'
import { places, type Locale } from '@/i18n/routing'

import { CountryList } from './country-list'

/** The page that is open, in every country and language. A list has fewer pages in one than in another: it opens at its first. */
export function CountrySwitch({ names }: { names: Record<Locale, string> }) {
  // The address on the screen and its changing parts belong together. The types cannot know that.
  const here = { pathname: usePathname(), params: { ...useParams(), page: [] } } as Parameters<
    typeof getPathname
  >[0]['href']
  const links = places.map(({ locale }) => ({ locale, href: getPathname({ href: here, locale }), name: names[locale] }))
  return <CountryList links={links} current={useLocale()} />
}
