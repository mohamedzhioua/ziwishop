import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { Collection } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { collectionSave, collectionsQuery, type SentCollection } from './collectionsQuery'
import { Form } from './Form'
import { FormPage } from './FormPage'
import { languages, type Language } from './languages'
import { Name } from './Name'
import { NameFields } from './NameFields'
import { UnknownPage } from './UnknownPage'

/** The page of one collection. It comes out of the whole list. */
export function CollectionPage({ id }: { id: string }) {
  const t = useTranslations()
  const list = useQuery(collectionsQuery)
  const collection = list.data?.collections.find((one) => one.id === id)
  if (list.data && !collection) return <UnknownPage />

  return (
    <FormPage
      back={{ to: '/content/collections', name: t('Collections.title') }}
      title={list.data && collection ? <Name {...list.data} texts={collection.texts} /> : t('Collections.collection')}
      asked={[list]}
      queryKey={collectionsQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        list.data &&
        collection && (
          <Form stored={collection} saving={collectionSave} onDiscard={openAgain} className="max-w-2xl">
            {(form) => (
              <>
                <NameFields {...form} mainLanguage={list.data.mainLanguage} />
                <section aria-labelledby="address" className="mt-6">
                  <h2 id="address" className="font-semibold">
                    {t('Collections.address')}
                  </h2>
                  <p className="mt-1 wrap-anywhere">
                    <bdi dir="ltr">{`/collections/${collection.address}`}</bdi>
                  </p>
                  <p className="mt-1 text-ink-soft">{t('Collections.aboutAddress')}</p>
                </section>
                <p className="mt-6 text-ink-soft">{t('Collections.notDeleted')}</p>
              </>
            )}
          </Form>
        )
      }
    </FormPage>
  )
}

/** Nobody has typed yet. All three languages stand there, because a save names each of them. */
const newCollection: SentCollection = {
  texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null })),
}

export function NewCollectionPage() {
  const t = useTranslations()
  const navigate = useNavigate()
  const list = useQuery(collectionsQuery)

  function openPageOf({ id }: Collection) {
    // It takes the place of this page: "back" then leads to the list, not to an empty form.
    const opened = navigate({ to: '/content/collections/$id', params: { id }, replace: true })
    // The button that was pressed is gone. The keyboard begins again at the title.
    void opened.then(() => document.querySelector('h1')?.focus())
  }

  return (
    <FormPage
      back={{ to: '/content/collections', name: t('Collections.title') }}
      title={t('Collections.new')}
      asked={[list]}
      queryKey={collectionsQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        list.data && (
          <Form
            stored={newCollection}
            saving={collectionSave}
            isNew
            onSaved={openPageOf}
            onDiscard={openAgain}
            className="max-w-2xl"
          >
            {(form) => <NameFields {...form} mainLanguage={list.data.mainLanguage} />}
          </Form>
        )
      }
    </FormPage>
  )
}
