import { languages, nameOf, places } from '@/i18n/routing'
import { inEachLanguage } from '@/lib/texts'

import { CountryList } from './country-list'
import { typefaces } from './typefaces'

const choose = 'Start.title'
type Title = typeof choose | 'NotFound.heading'

/** The question for the country in the three languages, and under it the way into each. Another title can stand above it. */
export async function CountryChoice({ title = choose }: { title?: Title }) {
  const links = places.map((place) => ({
    locale: place.locale,
    href: place.home,
    name: nameOf(place),
    className: `font-text ${typefaces[place.language]}`,
  }))
  const inThree = async (key: Title, className: string) =>
    (await inEachLanguage(key)).map(({ language, text }) => (
      <span
        key={language}
        lang={language}
        dir={languages[language].dir}
        className={`justify-self-start ${className} ${typefaces[language]}`}
      >
        {text}
      </span>
    ))
  return (
    <>
      <h1 id="title" className="grid gap-3">
        {await inThree(title, 'font-title text-h2')}
      </h1>
      {title !== choose && (
        <p id="choose" className="mt-8 grid gap-1">
          {await inThree(choose, 'font-text text-lead')}
        </p>
      )}
      <nav aria-labelledby={title === choose ? 'title' : 'choose'} className={title === choose ? 'mt-8' : 'mt-4'}>
        <CountryList links={links} />
      </nav>
    </>
  )
}
