import { Link } from '@tanstack/react-router'
import { useTranslations } from 'use-intl'
import { PlannedPage } from './PlannedPage'

const way = 'flex min-h-11 w-fit items-center underline underline-offset-4'

/** What the shop shows beside its products. Only the ways to the categories and to the size guides are built. */
export function ContentPage() {
  const t = useTranslations()

  return (
    <PlannedPage path="/content">
      <Link to="/content/categories" className={way}>
        {t('Categories.title')}
      </Link>
      <Link to="/content/size-guides" className={way}>
        {t('SizeGuides.title')}
      </Link>
    </PlannedPage>
  )
}
