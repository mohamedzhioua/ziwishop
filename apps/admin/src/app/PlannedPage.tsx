import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { menu, type MenuItem } from './menu'

/** A page that is in the menu but not built yet. `children` is the part of it that is there already. */
export function PlannedPage({ path, children }: { path: MenuItem['path']; children?: ReactNode }) {
  const t = useTranslations()
  const item = menu.find((entry) => entry.path === path)
  if (!item) return null

  return (
    <>
      <h1 className="text-xl font-semibold">{t(`Menu.${item.name}`)}</h1>
      {children}
      <p className="mt-2 text-ink-soft">{t(children ? 'Page.rest' : 'Page.planned', { step: item.step })}</p>
    </>
  )
}
