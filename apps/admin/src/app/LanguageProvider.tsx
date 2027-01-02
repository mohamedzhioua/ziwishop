import { useLayoutEffect, useState, type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { ChooseLanguage, firstLanguage, languages, rememberLanguage, type Language } from './languages'

interface Props {
  /** The shop of the page. It stands in front in the title of the tab. Without one: a page about no shop. */
  shop?: string
  children: ReactNode
}

/** Gives every page its texts, and turns the whole page around for Arabic. */
export function LanguageProvider({ shop, children }: Props) {
  const [language, setLanguage] = useState(firstLanguage)
  const { dir, texts } = languages[language]

  useLayoutEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = dir
    document.title = shop ? `${shop} | ${texts.Shell.title}` : texts.Shell.title
  }, [shop, language, dir, texts])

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
