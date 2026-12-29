import type { Language, Size } from '@ziwishop/api-client'
import { useFormatter, useLocale, useTranslations } from 'use-intl'
import { millimetresFrom, typedCentimetres } from '../lib/centimetres'
import type { SentMeasure } from './sizeGuidesQuery'

interface Props {
  measures: SentMeasure[]
  /** The list that all products share, in its order. */
  sizes: Size[]
  mainLanguage: Language
  /** Whether the number of a measure in its size at this place was refused, and still stands there as it was sent. */
  isWrong: (measure: SentMeasure, nth: number) => boolean
  onChange: (measures: SentMeasure[]) => void
}

/** The table as the shop shows it, with a field in each cell. When it is too wide, it alone moves sideways. */
export function SizeGuideNumbers({ measures, sizes, mainLanguage, isWrong, onChange }: Props) {
  const t = useTranslations()
  const format = useFormatter()
  const reader = useLocale()
  const anyWrong = measures.some((measure) => measure.measurements.some((_, nth) => isWrong(measure, nth)))

  /** What is typed as the name of a measure at this moment. Without one, its place stands above the column. */
  function nameOf({ texts }: SentMeasure, at: number) {
    const nameIn = (language: Language) => texts.find((text) => text.language === language)?.name?.trim()
    return nameIn(reader) || nameIn(mainLanguage) || t('Measures.measure', { place: at + 1 })
  }

  return (
    <section aria-labelledby="numbers" className="mt-8">
      <h2 id="numbers" className="font-semibold">
        {t('SizeGuides.numbers')}
      </h2>
      <p className="mt-1 text-ink-soft">{t('SizeGuides.half')}</p>
      {anyWrong && (
        <p id="number-wrong" className="mt-2 text-sm text-problem">
          {t('SizeGuides.notANumber', { example: typedCentimetres(format, 525) })}
        </p>
      )}
      <div className="mt-2 overflow-x-auto pb-1">
        <table>
          <thead className="align-bottom text-sm text-ink-soft">
            <tr>
              <th scope="col" className="min-w-14 text-start font-normal">
                {t('Products.size')}
              </th>
              {measures.map((measure, at) => (
                <th
                  key={at}
                  scope="col"
                  id={`number-${at}`}
                  className="max-w-36 min-w-24 ps-2 text-start font-normal wrap-anywhere"
                >
                  <bdi>{nameOf(measure, at)}</bdi>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {measures[0]?.measurements.map(({ sizeId }, nth) => (
              <tr key={sizeId}>
                <th scope="row" id={`number-${sizeId}`} className="pe-2 text-start font-normal">
                  <bdi>{sizes.find(({ id }) => id === sizeId)?.name}</bdi>
                </th>
                {measures.map((measure, at) => {
                  const { typed, millimetres } = measure.measurements[nth]!
                  const refused = isWrong(measure, nth)
                  return (
                    <td key={at} className="py-1 ps-2">
                      <input
                        inputMode="decimal"
                        dir="ltr"
                        value={typed ?? (millimetres === null ? '' : typedCentimetres(format, millimetres))}
                        onChange={({ target: { value } }) => {
                          const cell = { sizeId, typed: value, millimetres: millimetresFrom(value) }
                          onChange(
                            measures.with(at, { ...measure, measurements: measure.measurements.with(nth, cell) }),
                          )
                        }}
                        aria-labelledby={`number-${sizeId} number-${at}`}
                        aria-invalid={refused}
                        aria-describedby={refused ? 'number-wrong' : undefined}
                        className="min-h-11 w-24 rounded border border-line bg-panel px-3 aria-invalid:border-problem"
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
