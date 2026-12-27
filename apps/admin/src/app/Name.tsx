import type { ColourText, Language } from '@ziwishop/api-client'
import { useLocale } from 'use-intl'
import { languages } from './languages'

/** The name of a product or a colour in the reader's language. Where it is missing, the one in the main language. */
export function Name({ texts, mainLanguage }: { texts: ColourText[]; mainLanguage: Language }) {
  const reader = useLocale()
  const nameIn = (language: Language) => texts.find((text) => text.language === language)?.name

  return (
    nameIn(reader) ?? (
      <span lang={mainLanguage} dir={languages[mainLanguage].dir}>
        {nameIn(mainLanguage)}
      </span>
    )
  )
}
