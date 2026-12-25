import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'

import { SiteFrame } from '@/components/site-frame'
import { Link } from '@/i18n/navigation'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('NotFound')
  return { title: `${t('title')} | ZIWI` }
}

/** For every address that no page has. It stands outside `[locale]`, so it brings the frame along. */
export default function NotFound() {
  const t = useTranslations('NotFound')

  return (
    <SiteFrame>
      <section className="grid justify-items-start gap-5 px-gutter pt-section">
        <h1 className="text-h1">{t('heading')}</h1>
        <p className="max-w-[60ch] text-lead text-muted">{t('text')}</p>
        <Link href="/" className="bg-accent px-6 py-3 text-on-accent hover:underline">
          {t('home')}
        </Link>
      </section>
    </SiteFrame>
  )
}
