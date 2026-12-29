import type { Language, Size, SizeGuide } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import { languages, mainFirst } from './languages'
import { SizeGuideNumbers } from './SizeGuideNumbers'
import type { SentCell, SentMeasure, SentSizeGuide } from './sizeGuidesQuery'
import { SizeTicks } from './SizeTicks'
import { SortedRows } from './SortedRows'
import { TextField } from './TextField'

interface Props extends FormFields<SentSizeGuide> {
  /** The guide as the API holds it. A new one has none. */
  stored?: SizeGuide
  mainLanguage: Language
  /** The list that all products share, in its order. */
  sizes: Size[]
}

/** The names of a size guide, its measures in their order, its sizes, and the number of each measure in each size. */
export function SizeGuideFields(props: Props) {
  const { values: guide, change, sent, wrong, stored, mainLanguage, sizes } = props
  const { measures } = guide
  const t = useTranslations()
  const changeMeasures = (measures: SentMeasure[], next?: string) => change({ ...guide, measures }, next)
  const reason = (path: string) => wrong.find(({ field }) => field === path)?.code
  /** Where a measure stood in the last save. A reason goes with it to another place. */
  const sentPlace = (measure: SentMeasure) =>
    sent?.measures.findIndex(({ id, key }) => id === measure.id && key === measure.key) ?? -1

  // Every measure has the same sizes, so the first one says which they are.
  const sizesOf = (measures?: SentMeasure[]) => measures?.[0]?.measurements.map(({ sizeId }) => sizeId) ?? []
  const chosen = sizesOf(measures)
  const placeOf = ({ sizeId }: SentCell) => sizes.findIndex(({ id }) => id === sizeId)
  const changeCells = (change: (cells: SentCell[]) => SentCell[]) =>
    changeMeasures(measures.map((measure) => ({ ...measure, measurements: change(measure.measurements) })))
  const newMeasure = (): SentMeasure => ({
    key: Symbol('a new measure'),
    texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null })),
    measurements: chosen.map((sizeId) => ({ sizeId, millimetres: null })),
  })

  function isWrong(measure: SentMeasure, nth: number) {
    const cell = measure.measurements[nth]
    const at = sentPlace(measure)
    const before = sent?.measures[at]?.measurements ?? []
    const sentNth = before.findIndex(({ sizeId }) => sizeId === cell?.sizeId)
    const path = `/measures/${at}/measurements/${sentNth}/millimetres`
    return before[sentNth]?.typed === cell?.typed && reason(path) !== undefined
  }

  return (
    <>
      <fieldset>
        <legend className="font-semibold">{t('Product.name')}</legend>
        {mainFirst(guide.texts, mainLanguage).map((text) => {
          const at = guide.texts.indexOf(text)
          return (
            <TextField
              key={text.language}
              id={`name-${text.language}`}
              language={text.language}
              value={text.name}
              isMain={text.language === mainLanguage}
              // A new guide does not complain: nobody has typed yet.
              isMissing={stored !== undefined && !text.name?.trim()}
              // A reason belongs to the value that was sent, and goes away when that one is changed.
              reason={sent?.texts[at]?.name === text.name ? reason(`/texts/${at}/name`) : undefined}
              onChange={(name) => change({ ...guide, texts: guide.texts.with(at, { ...text, name }) })}
            />
          )
        })}
      </fieldset>
      <fieldset className="mt-8">
        <legend className="font-semibold">{t('Measures.title')}</legend>
        <p className="mt-1 mb-3 text-ink-soft">{t('Measures.about')}</p>
        <SortedRows texts="Measures" rows={measures} newRow={newMeasure} change={changeMeasures}>
          {(measure, at, buttons) => {
            const id = `measure-${at}`
            const sentAt = sentPlace(measure)
            const before = sent?.measures[sentAt]
            return (
              <div role="group" aria-labelledby={id} className="rounded border border-line p-3">
                <div className="flex items-center gap-2">
                  <p id={id} className="me-auto font-medium">
                    {t('Measures.measure', { place: at + 1 })}
                  </p>
                  {buttons}
                </div>
                {mainFirst(measure.texts, mainLanguage).map((text) => {
                  const isMain = text.language === mainLanguage
                  const nth = measure.texts.indexOf(text)
                  return (
                    <TextField
                      key={text.language}
                      id={`${id}-${text.language}`}
                      language={text.language}
                      value={text.name}
                      autoFocus={isMain && !measure.id}
                      isMain={isMain}
                      isMissing={measure.id !== undefined && !text.name?.trim()}
                      reason={before?.texts[nth] === text ? reason(`/measures/${sentAt}/texts/${nth}/name`) : undefined}
                      onChange={(name) =>
                        changeMeasures(
                          measures.with(at, { ...measure, texts: measure.texts.with(nth, { ...text, name }) }),
                        )
                      }
                    />
                  )
                })}
              </div>
            )
          }}
        </SortedRows>
      </fieldset>
      {/* The API keeps a size inside the measures. Without a measure there is nothing that could hold one. */}
      {measures.length > 0 && (
        <fieldset className="mt-8 min-w-0">
          <legend className="font-semibold">{t('Sizes.title')}</legend>
          <p className="mt-1 mb-3 text-ink-soft">{t('SizeGuides.sizes')}</p>
          <SizeTicks
            id="sizes"
            sizes={sizes}
            ticked={chosen}
            saved={sizesOf(stored?.measures)}
            aboutSaved={t('SizeGuides.saved')}
            onTick={(sizeId) =>
              changeCells((cells) =>
                [...cells, { sizeId, millimetres: null }].toSorted((one, other) => placeOf(one) - placeOf(other)),
              )
            }
            onUntick={(sizeId) => changeCells((cells) => cells.filter((cell) => cell.sizeId !== sizeId))}
          />
        </fieldset>
      )}
      {chosen.length > 0 && (
        <SizeGuideNumbers
          measures={measures}
          sizes={sizes}
          mainLanguage={mainLanguage}
          isWrong={isWrong}
          onChange={changeMeasures}
        />
      )}
      {stored && <p className="mt-6 text-ink-soft">{t('SizeGuides.notDeleted')}</p>}
    </>
  )
}
