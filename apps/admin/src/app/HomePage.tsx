import { useTranslations } from 'use-intl'
import { ApiStatus } from './ApiStatus'

export function HomePage() {
  const t = useTranslations('Menu')

  return (
    <>
      <h1 className="text-xl font-semibold">{t('home')}</h1>
      <ApiStatus />
    </>
  )
}
