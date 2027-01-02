'use client'

import { useParams } from 'next/navigation'

import { useHere } from '@/i18n/here'
import { getPathname, usePathname } from '@/i18n/navigation'
import { places, type Locale } from '@/i18n/routing'

import { CountryList } from './country-list'

/**
 * The page that is open, in every country and language of this shop. A list has fewer pages in one than in another: it opens at
 * its first.
 */
export function CountrySwitch({ names }: { names: Record<Locale, string> }) {
  const { shop, locale: current } = useHere()
  // The address on the screen and its changing parts belong together. The types cannot know that.
  const href = { pathname: usePathname(), params: { ...useParams(), page: [] } } as Parameters<
    typeof getPathname
  >[0]['href']
  const links = places.map(({ locale }) => ({ locale, href: getPathname({ shop, locale, href }), name: names[locale] }))
  return <CountryList shop={shop} links={links} current={current} />
}
