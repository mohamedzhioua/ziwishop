import type { ColourText } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { languages } from './languages'

/** The languages in which a text is missing: the name, or the description of what has one. */
export function MissingTexts({ texts }: { texts: (ColourText & { description?: string | null })[] }) {
  const t = useTranslations('Products')
  const missing = texts.filter(({ name, description }) => !name || description === null)
  if (missing.length === 0) return null

  return (
    <p className="flex flex-wrap gap-x-2 pb-2 font-normal text-waiting">
      <span>{t('missingTexts')}</span>
      {missing.map(({ language }) => (
        <span key={language} lang={language}>
          {languages[language].name}
        </span>
      ))}
    </p>
  )
}
