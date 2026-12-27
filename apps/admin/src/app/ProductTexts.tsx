import type { FieldCode, Language } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import { languages } from './languages'
import type { SentProduct } from './productQuery'

type Text = SentProduct['texts'][number]
type Kind = 'name' | 'description'

/** The name and the description of a product, each in the three languages, the main one first. */
export function ProductTexts(props: FormFields<SentProduct> & { mainLanguage: Language }) {
  const { values: product, change, sent, wrong, mainLanguage } = props
  const t = useTranslations('Product')
  const isMain = ({ language }: Text) => language === mainLanguage
  const mainFirst = [...product.texts.filter(isMain), ...product.texts.filter((text) => !isMain(text))]

  return (
    <>
      <p className="text-ink-soft">{t('about')}</p>
      {(['name', 'description'] as const).map((kind) => (
        <fieldset key={kind} className="mt-6">
          <legend className="font-semibold">{t(kind)}</legend>
          {mainFirst.map((text) => {
            const at = product.texts.indexOf(text)
            // A reason belongs to the text that was sent, and goes away when that one is changed.
            const isSent = sent?.texts[at]?.[kind] === text[kind]
            return (
              <TextField
                key={text.language}
                kind={kind}
                text={text}
                isMain={isMain(text)}
                // A new product does not complain: nobody has typed yet.
                isMissing={product.id !== undefined && !text[kind]?.trim()}
                reason={isSent ? wrong.find(({ field }) => field === `/texts/${at}/${kind}`)?.code : undefined}
                onChange={(value) => change({ ...product, texts: product.texts.with(at, { ...text, [kind]: value }) })}
              />
            )
          })}
        </fieldset>
      ))}
    </>
  )
}

interface FieldProps {
  kind: Kind
  text: Text
  isMain: boolean
  isMissing: boolean
  reason?: FieldCode
  onChange: (value: string) => void
}

/** One text in one language, written in the direction of that language, whatever the language of the admin is. */
function TextField({ kind, text, isMain, isMissing, reason, onChange }: FieldProps) {
  const t = useTranslations()
  const { name, dir } = languages[text.language]
  const id = `${kind}-${text.language}`
  const notes = [isMain && `${id}-main`, isMissing && `${id}-missing`, reason && `${id}-wrong`].filter(Boolean)
  const field = {
    id,
    lang: text.language,
    dir,
    value: text[kind] ?? '',
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    'aria-invalid': reason !== undefined,
    'aria-describedby': notes.join(' ') || undefined,
    className: 'mt-1 w-full rounded border border-line bg-panel px-3 aria-invalid:border-problem',
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-baseline gap-x-3 text-sm">
        <label htmlFor={id} lang={text.language}>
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
      </div>
      {kind === 'name' ? (
        <input {...field} className={`${field.className} min-h-11`} />
      ) : (
        <textarea {...field} rows={4} className={`${field.className} py-2`} />
      )}
      {reason && (
        <p id={`${id}-wrong`} className="mt-1.5 text-sm text-problem">
          {t(`FieldCode.${reason}`)}
        </p>
      )}
    </div>
  )
}
