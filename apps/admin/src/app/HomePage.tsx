import type { Country } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { ApiStatus } from './ApiStatus'
import { HomeNumbers } from './HomeNumbers'
import { HomeTasks } from './HomeTasks'

/** What waits for staff, how one country sells, and whether the API runs. */
export function HomePage({ country }: { country?: Country }) {
  const t = useTranslations('Menu')

  return (
    <>
      <h1 className="text-xl font-semibold">{t('home')}</h1>
      <div className="mt-4 grid max-w-3xl gap-4">
        <HomeTasks />
        <HomeNumbers country={country} />
      </div>
      <ApiStatus />
    </>
  )
}
