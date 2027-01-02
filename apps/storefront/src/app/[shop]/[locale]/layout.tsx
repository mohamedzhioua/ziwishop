import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import * as rootParams from 'next/root-params'

import { SiteFrame } from '@/components/site-frame'
import { author } from '@/content/author'
import { routing } from '@/i18n/routing'

// The build knows no shop, so it makes no page. Each is made when it is first asked for, and kept (docs/adr/0037).
export function generateStaticParams() {
  return []
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Site')
  return { title: { default: 'ZIWI', template: '%s | ZIWI' }, authors: author, description: t('description') }
}

export default async function SiteLayout({ children }: LayoutProps<'/[shop]/[locale]'>) {
  // These nine only. `proxy.ts` lets no other through.
  if (!hasLocale(routing.locales, await rootParams.locale())) notFound()
  return <SiteFrame>{children}</SiteFrame>
}
