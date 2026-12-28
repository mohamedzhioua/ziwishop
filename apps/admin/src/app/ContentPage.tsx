import { Link } from '@tanstack/react-router'
import { useTranslations } from 'use-intl'
import { PlannedPage } from './PlannedPage'

/** What the shop shows beside its products. Only the way to the categories is built. */
export function ContentPage() {
  const t = useTranslations('Categories')

  return (
    <PlannedPage path="/content">
      <Link to="/content/categories" className="inline-flex min-h-11 items-center underline underline-offset-4">
        {t('title')}
      </Link>
    </PlannedPage>
  )
}
