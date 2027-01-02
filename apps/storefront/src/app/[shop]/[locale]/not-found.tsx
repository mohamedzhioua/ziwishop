import type { Metadata } from 'next'
import { useTranslations } from 'next-intl'
import { getTranslations } from 'next-intl/server'

import { Link } from '@/i18n/navigation'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('NotFound')
  return { title: t('title') }
}

/** For an address that has a page but no content, such as a product that is gone. */
export default function NotFound() {
  const t = useTranslations('NotFound')

  return (
    <section className="grid justify-items-start gap-5 px-gutter pt-section">
      <h1 className="text-h1">{t('heading')}</h1>
      <p className="max-w-[60ch] text-lead text-muted">{t('text')}</p>
      <Link href="/" className="bg-accent px-6 py-3 text-on-accent hover:underline">
        {t('home')}
      </Link>
    </section>
  )
}
