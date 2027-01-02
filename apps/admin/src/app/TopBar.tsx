import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { LanguageSwitch } from './LanguageSwitch'

/** The bar on top of every page. `children` stand at its start. */
export function TopBar({ children }: { children?: ReactNode }) {
  const t = useTranslations('Shell')

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-panel px-4 py-3">
      {children}
      <span className="me-auto font-semibold">{t('title')}</span>
      <p className="order-last w-full text-sm text-waiting md:order-none md:w-auto">{t('warning')}</p>
      <LanguageSwitch />
    </header>
  )
}
