import { languages } from '@/i18n/routing'
import { inEachLanguage } from '@/lib/texts'

import { typefaces } from './typefaces'

import '@/app/globals.css'

/** "Not found" in the three languages, for an address that belongs to no shop. It names none, and it leads to none. */
export async function NoShop() {
  const texts = await inEachLanguage('NotFound.heading')
  return (
    <html lang="en" className={typefaces.en}>
      <body className="grid min-h-dvh items-center">
        <main className="px-gutter py-section">
          <h1 className="grid gap-3 font-title text-h2">
            {texts.map(({ language, text }) => (
              <span
                key={language}
                lang={language}
                dir={languages[language].dir}
                className={`justify-self-start ${typefaces[language]}`}
              >
                {text}
              </span>
            ))}
          </h1>
        </main>
      </body>
    </html>
  )
}
