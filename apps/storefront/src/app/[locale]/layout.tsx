import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { SiteFrame } from '@/components/site-frame'
import { routing } from '@/i18n/routing'

// These three only: any other first word of an address is a page that does not exist.
export const dynamicParams = false
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Site')
  return { title: { default: 'ZIWI', template: '%s | ZIWI' }, description: t('description') }
}

export default function SiteLayout({ children }: LayoutProps<'/[locale]'>) {
  return <SiteFrame>{children}</SiteFrame>
}
