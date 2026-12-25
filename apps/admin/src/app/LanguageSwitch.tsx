import { use } from 'react'
import { useLocale, useTranslations } from 'use-intl'
import { ChooseLanguage, languages, type Language } from './languages'

export function LanguageSwitch() {
  const t = useTranslations('Shell')
  const choose = use(ChooseLanguage)

  return (
    <select
      aria-label={t('language')}
      value={useLocale()}
      onChange={(event) => choose(event.target.value as Language)}
      className="min-h-11 rounded border border-line bg-panel px-2 text-sm md:min-h-9"
    >
      {Object.entries(languages).map(([language, { name }]) => (
        <option key={language} value={language} lang={language}>
          {name}
        </option>
      ))}
    </select>
  )
}
