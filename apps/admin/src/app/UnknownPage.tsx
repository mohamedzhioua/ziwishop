import { useTranslations } from 'use-intl'

/** For an address that no page has. */
export function UnknownPage() {
  const t = useTranslations('Page')
  return <h1 className="text-xl font-semibold">{t('notFound')}</h1>
}
