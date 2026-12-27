import { createContext } from 'react'
import ar from '../messages/ar.json'
import en from '../messages/en.json'
import fr from '../messages/fr.json'

type Texts = typeof en

/** What each language calls itself, which way it is read, and its texts. */
export const languages = {
  ar: { name: 'العربية', dir: 'rtl', texts: ar },
  fr: { name: 'Français', dir: 'ltr', texts: fr },
  en: { name: 'English', dir: 'ltr', texts: en },
} satisfies Record<string, { name: string; dir: 'ltr' | 'rtl'; texts: Texts }>

export type Language = keyof typeof languages

/** The same texts, with the one in the main language first. */
export const mainFirst = <Text extends { language: Language }>(texts: Text[], mainLanguage: Language): Text[] => [
  ...texts.filter(({ language }) => language === mainLanguage),
  ...texts.filter(({ language }) => language !== mainLanguage),
]

const isLanguage = (value: string): value is Language => Object.hasOwn(languages, value)

const KEPT_UNDER = 'ziwishop-admin-language'

/** What was chosen in this browser before; else the first of the browser's own languages that we have; else English. */
export function firstLanguage(): Language {
  const asked = [keptLanguage(), ...navigator.languages.map((tag) => tag.split('-')[0])]
  return asked.find((language) => language != null && isLanguage(language)) ?? 'en'
}

// A browser that blocks cookies answers both of these with an error. The admin works there too, without a memory.
function keptLanguage() {
  try {
    return localStorage.getItem(KEPT_UNDER)
  } catch {
    return null
  }
}

export function rememberLanguage(language: Language) {
  try {
    localStorage.setItem(KEPT_UNDER, language)
  } catch {
    // The choice then holds until the page is closed.
  }
}

/** Changes the language of the whole admin. */
export const ChooseLanguage = createContext<(language: Language) => void>(() => {})

// A language or a text that does not exist fails the type check.
declare module 'use-intl' {
  interface AppConfig {
    Locale: Language
    Messages: Texts
  }
}
