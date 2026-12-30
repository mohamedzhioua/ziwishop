import { useQuery } from '@tanstack/react-query'
import type { Bar } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { barQuery, barSave, type SentBar } from './barQuery'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { mainFirst } from './languages'
import { TextField } from './TextField'

/** The bar on top of the shop: one for each country, with a text in each language. One save carries all of them. */
export function BarPage() {
  const t = useTranslations()
  const bar = useQuery(barQuery)

  return (
    <FormPage
      back={{ to: '/content', name: t('Menu.content') }}
      title={t('Bar.title')}
      about={t('Bar.about')}
      asked={[bar]}
      queryKey={barQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        bar.data && (
          <Form<SentBar, Bar> stored={bar.data} saving={barSave} onDiscard={openAgain} className="max-w-2xl">
            {(form) => <Countries {...form} {...bar.data} />}
          </Form>
        )
      }
    </FormPage>
  )
}

function Countries(props: FormFields<SentBar> & Pick<Bar, 'longest' | 'mainLanguage'>) {
  const { values: bar, change, sent, wrong, longest, mainLanguage } = props
  const t = useTranslations()

  return bar.countries.map(({ country, texts }, at) => (
    <fieldset key={country} className="mt-6">
      <legend className="font-semibold">{t(`Country.${country}`)}</legend>
      {mainFirst(texts, mainLanguage).map((text) => {
        const nth = texts.indexOf(text)
        // As the API counts: without the spaces around a text, and an emoji as one letter.
        const left = longest - [...(text.text?.trim() ?? '')].length
        // A reason belongs to the text that was sent, and goes away when that one is changed.
        const isSent = sent?.countries[at]?.texts[nth]?.text === text.text
        return (
          <TextField
            key={text.language}
            id={`bar-${country}-${text.language}`}
            language={text.language}
            value={text.text}
            isMain={text.language === mainLanguage}
            // A country without any text has no bar. That is allowed, so nothing is missing.
            isMissing={!text.text?.trim() && texts.some(({ text }) => text?.trim())}
            hint={left < 0 ? t('Bar.tooMany', { count: -left }) : t('Bar.left', { count: left })}
            reason={
              isSent ? wrong.find(({ field }) => field === `/countries/${at}/texts/${nth}/text`)?.code : undefined
            }
            onChange={(value) => {
              const changed = { country, texts: texts.with(nth, { ...text, text: value }) }
              change({ ...bar, countries: bar.countries.with(at, changed) })
            }}
          />
        )
      })}
    </fieldset>
  ))
}
