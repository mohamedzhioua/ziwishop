import { useLayoutEffect, useState, type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { ChooseLanguage, firstLanguage, languages, rememberLanguage, type Language } from './languages'

/** Gives every page its texts, and turns the whole page around for Arabic. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(firstLanguage)
  const { dir, texts } = languages[language]

  useLayoutEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = dir
    document.title = texts.Shell.title
  }, [language, dir, texts])

  function choose(next: Language) {
    rememberLanguage(next)
    setLanguage(next)
  }

  return (
    <ChooseLanguage value={choose}>
      {/* A moment is shown by the clock of the person who reads it. */}
      <IntlProvider locale={language} messages={texts} timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}>
        {children}
      </IntlProvider>
    </ChooseLanguage>
  )
}
