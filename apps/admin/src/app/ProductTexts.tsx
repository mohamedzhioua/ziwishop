import type { Language } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import { mainFirst } from './languages'
import type { SentProduct } from './productQuery'
import { TextField } from './TextField'

/** The name and the description of a product, each in the three languages, the main one first. */
export function ProductTexts(props: FormFields<SentProduct> & { mainLanguage: Language }) {
  const { values: product, change, sent, wrong, mainLanguage } = props
  const t = useTranslations('Product')

  return (
    <>
      <p className="text-ink-soft">{t('about')}</p>
      {(['name', 'description'] as const).map((kind) => (
        <fieldset key={kind} className="mt-6">
          <legend className="font-semibold">{t(kind)}</legend>
          {mainFirst(product.texts, mainLanguage).map((text) => {
            const at = product.texts.indexOf(text)
            // A reason belongs to the text that was sent, and goes away when that one is changed.
            const isSent = sent?.texts[at]?.[kind] === text[kind]
            return (
              <TextField
                key={text.language}
                id={`${kind}-${text.language}`}
                language={text.language}
                value={text[kind]}
                isLong={kind === 'description'}
                isMain={text.language === mainLanguage}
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
