import type { FactChoices, FieldCode, Fit, Language } from '@ziwishop/api-client'
import { useLocale, useTranslations } from 'use-intl'
import { inWordsOf } from './factsQuery'
import type { FormFields } from './Form'
import { mainFirst } from './languages'
import { NumberField } from './NumberField'
import type { SentFacts, SentProduct, SentShare } from './productQuery'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

interface Props extends FormFields<SentProduct> {
  mainLanguage: Language
  choices: FactChoices
}

const FITS = ['slim', 'regular', 'relaxed'] as const satisfies Fit[]

/** What a product is like besides its texts: fit, fabric, lining, care and origin. Each of them may be missing. */
export function ProductFacts({ values: product, change, sent, wrong, mainLanguage, choices }: Props) {
  const t = useTranslations()
  const reader = useLocale()
  const { facts } = product
  // A new product has none yet.
  if (!facts) return
  const before = sent?.facts
  const reason = (path: string) => wrong.find(({ field }) => field === `/facts${path}`)?.code
  const changeFacts = (changed: Partial<SentFacts>, next?: string) =>
    change({ ...product, facts: { ...facts, ...changed } }, next)
  /** The reason beside a value, as long as it is the one that was sent. */
  const saidOf = (kind: 'fit' | 'origin') => {
    const code = before?.[kind] === facts[kind] ? reason(`/${kind}`) : undefined
    return code && t(`FieldCode.${code}`)
  }

  return (
    <fieldset className="mt-8 min-w-0">
      <legend className="font-semibold">{t('Facts.title')}</legend>
      <p className="mt-1 text-ink-soft">{t('Facts.about')}</p>
      <div className="mt-3 max-w-xs">
        <SelectField
          id="fit"
          label={t('Facts.fit')}
          value={facts.fit ?? ''}
          nothing="–"
          options={FITS.map((fit) => ({ value: fit, label: t(`Fit.${fit}`) }))}
          reason={saidOf('fit')}
          onChange={(fit) => changeFacts({ fit: fit || null })}
        />
      </div>
      {(['fabric', 'lining'] as const).map((part) => (
        <Shares
          key={part}
          part={part}
          fibres={inWordsOf(reader, choices.fibres)}
          shares={facts[part]}
          sent={before?.[part]}
          reason={(path) => reason(`/${part}${path}`)}
          onChange={(shares, next) => changeFacts({ [part]: shares }, next)}
        />
      ))}
      <fieldset className="mt-5 min-w-0">
        <legend className="text-sm">{t('Facts.care')}</legend>
        {mainFirst(facts.care, mainLanguage).map((care) => {
          const at = facts.care.indexOf(care)
          return (
            <TextField
              key={care.language}
              id={`care-${care.language}`}
              language={care.language}
              value={care.text}
              isLong
              isMain={care.language === mainLanguage}
              // Without any text the shop says nothing about the care. That is allowed, so nothing is missing.
              isMissing={!care.text?.trim() && facts.care.some(({ text }) => text?.trim())}
              reason={before?.care[at]?.text === care.text ? reason(`/care/${at}/text`) : undefined}
              onChange={(text) => changeFacts({ care: facts.care.with(at, { ...care, text }) })}
            />
          )
        })}
      </fieldset>
      <div className="mt-5 max-w-xs">
        <SelectField
          id="origin"
          label={t('Facts.origin')}
          value={facts.origin ?? ''}
          nothing="–"
          options={inWordsOf(reader, choices.countries)}
          reason={saidOf('origin')}
          onChange={(origin) => changeFacts({ origin: origin || null })}
        />
      </div>
    </fieldset>
  )
}

interface SharesProps {
  part: 'fabric' | 'lining'
  fibres: { value: string; label: string }[]
  shares: SentShare[]
  /** The same ones, as the last save sent them. */
  sent?: SentShare[]
  /** What was wrong in them at a path such as `/1/percent`, or with all of them together at an empty one. */
  reason: (path: string) => FieldCode | undefined
  /** `next` gets the keyboard. */
  onChange: (shares: SentShare[], next?: string) => void
}

/** The fibres of the fabric or of the main lining, each with its share. */
function Shares({ part, fibres, shares, sent, reason, onChange }: SharesProps) {
  const t = useTranslations()
  const isSentPercent = ({ percent, typed }: SentShare, at: number) =>
    sent?.[at]?.percent === percent && sent[at]?.typed === typed
  // It is about every share, so it goes away when one of them is changed, added or taken away.
  const together = sent?.length === shares.length && shares.every(isSentPercent) ? reason('') : undefined

  return (
    <fieldset className="mt-5 min-w-0">
      <legend className="text-sm">{t(`Facts.${part}`)}</legend>
      {shares.length > 0 && (
        <ol className="mt-1 max-w-md space-y-2">
          {shares.map((share, at) => {
            const { fibre, percent, typed } = share
            const place = at + 1
            const id = `${part}-${at}`
            const wrongFibre = sent?.[at]?.fibre === fibre ? reason(`/${at}/fibre`) : undefined
            const wrongPercent = isSentPercent(share, at) ? reason(`/${at}/percent`) : undefined
            const isEmpty = wrongPercent === 'missing' && !typed?.trim()
            return (
              // The place is the key: what stands in a row changes, and no row loses the keyboard.
              <li key={at} className="grid grid-cols-[minmax(0,1fr)_5rem_auto_auto] items-start gap-2">
                <SelectField
                  id={id}
                  label={t('Facts.fibre', { place })}
                  isLabelHidden
                  value={fibre}
                  nothing={t('Facts.chooseFibre')}
                  options={fibres}
                  // A row that somebody has just added.
                  autoFocus={!fibre && percent === null}
                  reason={wrongFibre && t(wrongFibre === 'taken' ? 'Facts.fibreTwice' : `FieldCode.${wrongFibre}`)}
                  onChange={(fibre) => onChange(shares.with(at, { ...share, fibre }))}
                />
                <NumberField
                  id={`${id}-percent`}
                  label={t('Facts.percent', { place })}
                  isLabelHidden
                  value={percent}
                  typed={typed}
                  reason={wrongPercent && t(isEmpty ? 'FieldCode.missing' : 'Facts.notAShare')}
                  reasonAt={together && `${part}-together`}
                  onChange={(percent, typed) => onChange(shares.with(at, { ...share, percent, typed }))}
                />
                <span aria-hidden className="py-2.5">
                  %
                </span>
                <button
                  type="button"
                  aria-label={t('Facts.remove', { place })}
                  onClick={() => onChange(shares.toSpliced(at, 1), `${part}-add`)}
                  className="size-11 rounded border border-line hover:bg-panel"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {together && (
        <p id={`${part}-together`} className="mt-1.5 text-sm text-problem">
          {t(`FieldCode.${together}`)}
        </p>
      )}
      <button
        id={`${part}-add`}
        type="button"
        onClick={() => onChange([...shares, { fibre: '', percent: null }])}
        className="mt-2 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
      >
        {t(`Facts.add-${part}`)}
      </button>
    </fieldset>
  )
}
