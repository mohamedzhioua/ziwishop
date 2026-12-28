import { languages, nameOf, places } from '@/i18n/routing'
import { inEachLanguage } from '@/lib/texts'

import { CountryList } from './country-list'
import { typefaces } from './typefaces'

/** One sentence in the three languages, and under it the way into every country. */
export async function CountryChoice({ title }: { title: 'Start.title' | 'NotFound.heading' }) {
  const links = places.map((place) => ({
    locale: place.locale,
    href: place.home,
    name: nameOf(place),
    className: `font-text ${typefaces[place.language]}`,
  }))
  return (
    <>
      <h1 className="grid gap-3">
        {(await inEachLanguage(title)).map(({ language, text }) => (
          <span
            key={language}
            lang={language}
            dir={languages[language].dir}
            className={`justify-self-start font-title text-h2 ${typefaces[language]}`}
          >
            {text}
          </span>
        ))}
      </h1>
      <nav className="mt-8">
        <CountryList links={links} />
      </nav>
    </>
  )
}
