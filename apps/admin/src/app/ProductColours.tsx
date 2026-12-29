import type { Currency, Language, Size } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { ColourModel } from './ColourModel'
import { ColourPictures } from './ColourPictures'
import { ColourSizes } from './ColourSizes'
import type { FormFields } from './Form'
import { languages, mainFirst } from './languages'
import type { SentColour, SentProduct } from './productQuery'
import { SortedRows } from './SortedRows'
import { TextField } from './TextField'

interface Props extends FormFields<SentProduct> {
  mainLanguage: Language
  /** The list that all products share, in its order. */
  sizes: Size[]
  currencies: Currency[]
}

/** Nobody has typed yet. */
const newColour = (): SentColour => ({
  key: Symbol('a new colour'),
  texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null })),
  variants: [],
  model: null,
})

/**
 * The colours of a product in the order of the shop: each with its name in the three languages, the main one first, with
 * its sizes, with its pictures and with who wears it there.
 */
export function ProductColours({ values: product, change, sent, wrong, mainLanguage, sizes, currencies }: Props) {
  const { colours } = product
  const t = useTranslations('Colours')
  const need = useTranslations('ColourNeed')
  const changeColours = (colours: SentColour[], next?: string) => change({ ...product, colours }, next)

  return (
    <fieldset className="mt-8">
      <legend className="font-semibold">{t('title')}</legend>
      <p className="mt-1 mb-3 text-ink-soft">{t('about')}</p>
      <SortedRows texts="Colours" rows={colours} newRow={newColour} change={changeColours}>
        {(colour, at, buttons) => {
          const id = `colour-${at}`
          // A reason belongs to the value that was sent. It goes with its colour to another place, and away when that value
          // is changed.
          const sentAt = sent?.colours.findIndex(({ id, key }) => id === colour.id && key === colour.key) ?? -1
          const before = sent?.colours[sentAt]
          const reason = (path: string) =>
            wrong.find(({ field }) => field.startsWith(`/colours/${sentAt}${path}`))?.code
          return (
            <div role="group" aria-labelledby={id} className="rounded border border-line p-3">
              <div className="flex items-center gap-2">
                <p id={id} className="me-auto font-medium">
                  {t('colour', { place: at + 1 })}
                </p>
                {buttons}
              </div>
              {colour.missing?.map((what) => (
                <p key={what} className="mt-2 text-sm text-waiting">
                  {need(what)}
                </p>
              ))}
              {mainFirst(colour.texts, mainLanguage).map((text) => {
                const isMain = text.language === mainLanguage
                const nth = colour.texts.indexOf(text)
                return (
                  <TextField
                    key={text.language}
                    id={`${id}-${text.language}`}
                    language={text.language}
                    value={text.name}
                    autoFocus={isMain && !colour.id}
                    isMain={isMain}
                    // A new colour does not complain.
                    isMissing={colour.id !== undefined && !text.name?.trim()}
                    reason={before?.texts[nth] === text ? reason(`/texts/${nth}/name`) : undefined}
                    onChange={(name) =>
                      changeColours(colours.with(at, { ...colour, texts: colour.texts.with(nth, { ...text, name }) }))
                    }
                  />
                )
              })}
              <ColourSizes
                id={id}
                sizes={sizes}
                currencies={currencies}
                variants={colour.variants}
                ofProduct={colours.flatMap(({ variants }) => variants)}
                sent={before?.variants}
                reason={(path) => reason(`/variants${path}`)}
                onChange={(variants) => changeColours(colours.with(at, { ...colour, variants }))}
              />
              <ColourPictures
                id={id}
                product={product}
                colour={colour}
                mainLanguage={mainLanguage}
                sent={before?.pictures}
                reason={(path) => reason(`/pictures${path}`)}
                onChange={(pictures, next) => changeColours(colours.with(at, { ...colour, pictures }), next)}
              />
              <ColourModel
                id={id}
                sizes={sizes}
                model={colour.model}
                sent={before?.model}
                reason={(path) => reason(`/model${path}`)}
                onChange={(model) => changeColours(colours.with(at, { ...colour, model }))}
              />
            </div>
          )
        }}
      </SortedRows>
    </fieldset>
  )
}
