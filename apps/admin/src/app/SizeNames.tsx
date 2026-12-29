import type { FieldCode } from '@ziwishop/api-client'
import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { languages, type Language } from './languages'
import type { SentSizes } from './sizesQuery'
import { TextField } from './TextField'

type Texts = NonNullable<SentSizes[number]['texts']>

interface Props {
  /** Every id in here begins with it. */
  id: string
  /** Where the size stands in the list, counted from 1. */
  place: number
  /** None for a new size as long as nobody typed one. */
  texts?: Texts
  /** What was wrong in them at a path such as `/1/name`. */
  reason: (path: string) => FieldCode | undefined
  onChange: (texts: Texts) => void
}

const none: Texts = (Object.keys(languages) as Language[]).map((language) => ({ language, name: null }))

/** The names of a size in each language, closed: S, M and L need none. The ones that are there stand on the closed line. */
export function SizeNames({ id, place, texts = none, reason, onChange }: Props) {
  const t = useTranslations('Sizes')
  const [isOpened, setOpened] = useState(false)
  const reasons = texts.map((_, at) => reason(`/${at}/name`))

  return (
    // A field that is refused is seen, also when somebody had closed this again.
    <details
      open={isOpened || reasons.some(Boolean)}
      onToggle={(event) => setOpened(event.currentTarget.open)}
      className="group w-full ps-20 open:pb-3"
    >
      <summary className="py-2.5 text-sm text-ink-soft hover:text-ink">
        {t('names', { place })}
        {texts.map(
          ({ language, name }) =>
            name?.trim() && (
              <span key={language} className="ms-3 inline-block text-ink group-open:hidden">
                <bdi lang={language}>{name}</bdi>
              </span>
            ),
        )}
      </summary>
      <p className="text-sm text-ink-soft">{t('emptyName')}</p>
      {texts.map((text, at) => (
        <TextField
          key={text.language}
          id={`${id}-${text.language}`}
          language={text.language}
          value={text.name}
          isMain={false}
          isMissing={false}
          reason={reasons[at]}
          onChange={(name) => onChange(texts.with(at, { ...text, name }))}
        />
      ))}
    </details>
  )
}
