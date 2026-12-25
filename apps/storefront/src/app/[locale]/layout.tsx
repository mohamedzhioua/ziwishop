import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import * as rootParams from 'next/root-params'

import { SiteFrame } from '@/components/site-frame'
import { routing } from '@/i18n/routing'

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Site')
  return { title: { default: 'ZIWI', template: '%s | ZIWI' }, description: t('description') }
}

export default async function SiteLayout({ children }: LayoutProps<'/[locale]'>) {
  // These three only: any other first word of an address is a page that does not exist.
  if (!hasLocale(routing.locales, await rootParams.locale())) notFound()
  return <SiteFrame>{children}</SiteFrame>
}
