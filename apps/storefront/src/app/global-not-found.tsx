import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { SiteFrame } from '@/components/site-frame'

import NotFound from './[locale]/not-found'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('NotFound')
  return { title: `${t('title')} | ZIWI` }
}

/** For every address that no page has. It stands outside `[locale]`, so it brings the frame along. */
export default function GlobalNotFound() {
  return (
    <SiteFrame>
      <NotFound />
    </SiteFrame>
  )
}
