import { useTranslations } from 'next-intl'

import { LanguageSwitch } from './language-switch'

export function SiteFooter() {
  const t = useTranslations()

  return (
    <footer className="mt-section grid gap-4 border-t border-line px-gutter pt-6 pb-11 text-small text-muted">
      <LanguageSwitch label={t('Site.languages')} />
      <div className="grid gap-2">
        <p>© ZIWI</p>
        <p>{t('Footer.sample')}</p>
      </div>
    </footer>
  )
}
