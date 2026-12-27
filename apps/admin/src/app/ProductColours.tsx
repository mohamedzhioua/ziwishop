import type { Language } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import { languages, mainFirst } from './languages'
import type { SentProduct } from './productQuery'
import { SortedRows } from './SortedRows'
import { TextField } from './TextField'

type Colour = SentProduct['colours'][number]

/** Nobody has typed yet. Its texts are made anew each time, because a reason belongs to the very text that was sent. */
const newColour = (): Colour => ({
  texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null })),
})

/** The colours of a product in the order of the shop, each with its name in the three languages, the main one first. */
export function ProductColours(props: FormFields<SentProduct> & { mainLanguage: Language }) {
  const { values: product, change, sent, wrong, mainLanguage } = props
  const { colours } = product
  const t = useTranslations('Colours')
  const changeColours = (colours: Colour[], next?: string) => change({ ...product, colours }, next)

  return (
    <fieldset className="mt-8">
      <legend className="font-semibold">{t('title')}</legend>
      <p className="mt-1 mb-3 text-ink-soft">{t('about')}</p>
      <SortedRows texts="Colours" rows={colours} newRow={newColour} change={changeColours}>
        {(colour, at, buttons) => (
          <div role="group" aria-labelledby={`colour-${at}`} className="rounded border border-line p-3">
            <div className="flex items-center gap-2">
              <p id={`colour-${at}`} className="me-auto font-medium">
                {t('colour', { place: at + 1 })}
              </p>
              {buttons}
            </div>
            {mainFirst(colour.texts, mainLanguage).map((text) => {
              const isMain = text.language === mainLanguage
              const nth = colour.texts.indexOf(text)
              // A reason belongs to the text that was sent. It goes with its colour to another place, and away when the
              // text is changed.
              const sentAt = sent?.colours.findIndex(({ texts }) => texts.includes(text))
              return (
                <TextField
                  key={text.language}
                  id={`colour-${at}-${text.language}`}
                  language={text.language}
                  value={text.name}
                  autoFocus={isMain && !colour.id}
                  isMain={isMain}
                  // A new colour does not complain.
                  isMissing={colour.id !== undefined && !text.name?.trim()}
                  reason={wrong.find(({ field }) => field === `/colours/${sentAt}/texts/${nth}/name`)?.code}
                  onChange={(name) =>
                    changeColours(colours.with(at, { ...colour, texts: colour.texts.with(nth, { ...text, name }) }))
                  }
                />
              )
            })}
          </div>
        )}
      </SortedRows>
    </fieldset>
  )
}
