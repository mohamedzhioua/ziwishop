import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'

import { CountryChoice } from '@/components/country-choice'
import { NoShop } from '@/components/no-shop'
import { SiteFrame } from '@/components/site-frame'
import { StartFrame } from '@/components/start-frame'
import { author } from '@/content/author'
import { routing } from '@/i18n/routing'

import NotFound from './[shop]/[locale]/not-found'

/** How much of the address is right. `proxy.ts` hands over the shop, and the country and language, if it has them. */
async function whereItIs() {
  const asked = await headers()
  if (!asked.get('x-shop')) return 'nowhere'
  return hasLocale(routing.locales, asked.get('x-next-intl-locale')) ? 'in a country' : 'in a shop'
}

export async function generateMetadata(): Promise<Metadata> {
  const where = await whereItIs()
  if (where === 'nowhere') return { title: '404' }
  if (where === 'in a shop') return { title: '404 | ZIWI', authors: author }
  const t = await getTranslations('NotFound')
  return { title: `${t('title')} | ZIWI`, authors: author }
}

/** For every address that no page has. It stands outside the other pages, so it brings a frame along. */
export default async function GlobalNotFound() {
  switch (await whereItIs()) {
    case 'in a country':
      return (
        <SiteFrame>
          <NotFound />
        </SiteFrame>
      )
    case 'in a shop':
      return (
        <StartFrame>
          <CountryChoice title="NotFound.heading" />
        </StartFrame>
      )
    case 'nowhere':
      return <NoShop />
  }
}
