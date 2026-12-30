import type { ReactNode } from 'react'

import { languages, type Language } from '@/i18n/routing'

/** A text of an answer of the API, as a page shows it. `path` says where in the answer it stands. */
export type Said = (path: string, text: string) => ReactNode

interface Answer {
  mainLanguage: Language
  /** The paths of the texts that are missing in the reader's language. They came in the main one. */
  inMainLanguage: string[]
}

/** What an element says to a screen reader when its text came in the main language. Nothing otherwise. */
export const languageOf = ({ inMainLanguage, mainLanguage }: Answer, path: string) =>
  inMainLanguage.includes(path) ? { lang: mainLanguage, dir: languages[mainLanguage].dir } : {}

export const textsOf = (answer: Answer): Said =>
  function said(path, text) {
    const language = languageOf(answer, path)
    return language.lang ? <span {...language}>{text}</span> : text
  }
