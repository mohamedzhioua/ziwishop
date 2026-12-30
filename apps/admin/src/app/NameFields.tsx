import type { ColourText, Language } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import type { FormFields } from './Form'
import { mainFirst } from './languages'
import { TextField } from './TextField'

/** What has a name in each language and nothing else to say about it, such as a category. */
interface Named {
  id?: string
  texts: ColourText[]
}

interface Props<Values> extends Pick<FormFields<Values>, 'values' | 'change' | 'sent' | 'wrong'> {
  mainLanguage: Language
}

/** The names of a category or a collection in the three languages, the main one first. */
export function NameFields<Values extends Named>({ values, change, sent, wrong, mainLanguage }: Props<Values>) {
  const t = useTranslations('Product')

  return (
    <fieldset>
      <legend className="font-semibold">{t('name')}</legend>
      {mainFirst(values.texts, mainLanguage).map((text) => {
        const at = values.texts.indexOf(text)
        // A reason belongs to the value that was sent, and goes away when that one is changed.
        const isSent = sent?.texts[at]?.name === text.name
        return (
          <TextField
            key={text.language}
            id={`name-${text.language}`}
            language={text.language}
            value={text.name}
            isMain={text.language === mainLanguage}
            // A new one does not complain: nobody has typed yet.
            isMissing={values.id !== undefined && !text.name?.trim()}
            reason={isSent ? wrong.find(({ field }) => field === `/texts/${at}/name`)?.code : undefined}
            onChange={(name) => change({ ...values, texts: values.texts.with(at, { ...text, name }) })}
          />
        )
      })}
    </fieldset>
  )
}
