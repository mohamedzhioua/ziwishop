import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'

import { CountryChoice } from '@/components/country-choice'
import { SiteFrame } from '@/components/site-frame'
import { StartFrame } from '@/components/start-frame'
import { author } from '@/content/author'
import { routing } from '@/i18n/routing'

import NotFound from './[locale]/not-found'

/** `proxy.ts` hands over the country and language of the address, if it has them. */
const isInACountry = async () => hasLocale(routing.locales, (await headers()).get('x-next-intl-locale'))

export async function generateMetadata(): Promise<Metadata> {
  if (!(await isInACountry())) return { title: '404 | ZIWI', authors: author }
  const t = await getTranslations('NotFound')
  return { title: `${t('title')} | ZIWI`, authors: author }
}

/** For every address that no page has. It stands outside the other pages, so it brings a frame along. */
export default async function GlobalNotFound() {
  return (await isInACountry()) ? (
    <SiteFrame>
      <NotFound />
    </SiteFrame>
  ) : (
    <StartFrame>
      <CountryChoice title="NotFound.heading" />
    </StartFrame>
  )
}
