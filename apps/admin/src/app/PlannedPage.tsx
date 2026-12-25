import { useTranslations } from 'use-intl'
import { menu, type MenuItem } from './menu'

/** A page that is in the menu but not built yet. */
export function PlannedPage({ path }: { path: MenuItem['path'] }) {
  const t = useTranslations()
  const item = menu.find((entry) => entry.path === path)
  if (!item) return null

  return (
    <>
      <h1 className="text-xl font-semibold">{t(`Menu.${item.name}`)}</h1>
      <p className="mt-2 text-ink-soft">{t('Page.planned', { step: item.step })}</p>
    </>
  )
}
