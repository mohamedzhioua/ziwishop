import { useTranslations } from 'use-intl'

/** The way to the list of all shops. A plain link, so that the next page is loaded anew and knows nothing of this shop. */
export function AllShops({ className }: { className: string }) {
  const t = useTranslations('Shell')

  return (
    <a href="/" className={className}>
      {t('allShops')}
    </a>
  )
}
