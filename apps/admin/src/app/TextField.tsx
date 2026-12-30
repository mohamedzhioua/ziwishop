import type { FieldCode, Language } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { languages } from './languages'

interface Props {
  id: string
  language: Language
  value: string | null
  /** Whether it has several lines, such as a description. */
  isLong?: boolean
  /** Whether it gets the keyboard as soon as it is there. */
  autoFocus?: boolean
  isMain: boolean
  isMissing: boolean
  /** What else to know about it, such as what happens without this text, or how many letters are left. */
  hint?: string
  reason?: FieldCode
  onChange: (value: string) => void
}

/** One text in one language, written in the direction of that language, whatever the language of the admin is. */
export function TextField(props: Props) {
  const { id, language, value, isLong, autoFocus, isMain, isMissing, hint, reason, onChange } = props
  const t = useTranslations()
  const { name, dir } = languages[language]
  const notes = [
    isMain && `${id}-main`,
    isMissing && `${id}-missing`,
    hint && `${id}-hint`,
    reason && `${id}-wrong`,
  ].filter(Boolean)
  const field = {
    id,
    lang: language,
    dir,
    value: value ?? '',
    autoFocus,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    'aria-invalid': reason !== undefined,
    'aria-describedby': notes.join(' ') || undefined,
    className: 'mt-1 w-full rounded border border-line bg-panel px-3 aria-invalid:border-problem',
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
        <label htmlFor={id} lang={language}>
          {name}
        </label>
        {isMain && (
          <span id={`${id}-main`} className="text-ink-soft">
            {t('Product.mainLanguage')}
          </span>
        )}
        {isMissing && (
          <span id={`${id}-missing`} className="text-waiting">
            {t('Product.missing')}
          </span>
        )}
        {hint && (
          <span id={`${id}-hint`} className="text-ink-soft">
            {hint}
          </span>
        )}
      </div>
      {isLong ? (
        <textarea {...field} rows={4} className={`${field.className} py-2`} />
      ) : (
        <input {...field} className={`${field.className} min-h-11`} />
      )}
      {reason && (
        <p id={`${id}-wrong`} className="mt-1.5 text-sm text-problem">
          {t(reason === 'not-valid' && !isLong ? 'Form.notAName' : `FieldCode.${reason}`)}
        </p>
      )}
    </div>
  )
}
