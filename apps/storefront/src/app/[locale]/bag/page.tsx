import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'

import { BagView } from '@/components/bag-view'
import { EmptyGroup } from '@/components/empty-group'
import { nameOf, places, type Locale } from '@/i18n/routing'

// Made at each visit. No part of its address changes, so the build would make it, and without a menu and a bar
// (docs/adr/0030). What is in the bag is not in here all the same: the browser asks for it.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Bag')
  return { title: t('title'), robots: { index: false } }
}

export default async function BagPage() {
  const t = await getTranslations('Bag')
  const { Bag, Refused, Unavailable } = await getMessages()
  const names = Object.fromEntries(places.map((place) => [place.locale, nameOf(place)])) as Record<Locale, string>

  return (
    <div className="border-t border-line">
      <h1 id="bag" tabIndex={-1} className="mx-gutter mt-4 text-h2">
        {t('title')}
      </h1>
      <noscript>
        <p className="px-gutter pt-6 text-lead">{t('noScript')}</p>
      </noscript>
      <NextIntlClientProvider messages={{ Bag, Refused, Unavailable }}>
        <BagView empty={<EmptyGroup text={t('empty')} />} names={names} />
      </NextIntlClientProvider>
    </div>
  )
}
