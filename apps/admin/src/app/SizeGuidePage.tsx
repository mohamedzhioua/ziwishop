import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { SizeGuide } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { Form } from './Form'
import { FormPage } from './FormPage'
import { languages, type Language } from './languages'
import { Name } from './Name'
import { SizeGuideFields } from './SizeGuideFields'
import { sizeGuideSave, sizeGuidesQuery, type SentSizeGuide } from './sizeGuidesQuery'
import { sizesQuery } from './sizesQuery'
import { UnknownPage } from './UnknownPage'

/** The page of one size guide. It comes out of the whole list, which holds every guide with its table. */
export function SizeGuidePage({ id }: { id: string }) {
  const t = useTranslations()
  const list = useQuery(sizeGuidesQuery)
  const sizes = useQuery(sizesQuery)
  const guide = list.data?.sizeGuides.find((one) => one.id === id)
  if (list.data && !guide) return <UnknownPage />

  return (
    <FormPage
      back={{ to: '/content/size-guides', name: t('SizeGuides.title') }}
      title={list.data && guide ? <Name {...list.data} texts={guide.texts} /> : t('SizeGuides.guide')}
      asked={[list, sizes]}
      queryKey={sizeGuidesQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        list.data &&
        guide &&
        sizes.data && (
          <Form<SentSizeGuide, SizeGuide>
            stored={guide}
            saving={sizeGuideSave}
            onDiscard={openAgain}
            className="max-w-2xl"
          >
            {(form) => <SizeGuideFields {...form} stored={guide} {...list.data} {...sizes.data} />}
          </Form>
        )
      }
    </FormPage>
  )
}

/** Nobody has typed yet. All three languages stand there, because a save names each of them. */
const newGuide: SentSizeGuide = {
  texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null })),
  measures: [],
}

export function NewSizeGuidePage() {
  const t = useTranslations()
  const navigate = useNavigate()
  const list = useQuery(sizeGuidesQuery)
  const sizes = useQuery(sizesQuery)

  function openPageOf({ id }: SizeGuide) {
    // It takes the place of this page: "back" then leads to the list, not to an empty form.
    const opened = navigate({ to: '/content/size-guides/$id', params: { id }, replace: true })
    // The button that was pressed is gone. The keyboard begins again at the title.
    void opened.then(() => document.querySelector('h1')?.focus())
  }

  return (
    <FormPage
      back={{ to: '/content/size-guides', name: t('SizeGuides.title') }}
      title={t('SizeGuides.new')}
      asked={[list, sizes]}
      queryKey={sizeGuidesQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        list.data &&
        sizes.data && (
          <Form
            stored={newGuide}
            saving={sizeGuideSave}
            isNew
            onSaved={openPageOf}
            onDiscard={openAgain}
            className="max-w-2xl"
          >
            {(form) => <SizeGuideFields {...form} {...list.data} {...sizes.data} />}
          </Form>
        )
      }
    </FormPage>
  )
}
