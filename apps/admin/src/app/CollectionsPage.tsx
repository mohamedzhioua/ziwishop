import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { Collection, CollectionList } from '@ziwishop/api-client'
import { useLocale, useTranslations } from 'use-intl'
import { collectionOrderSave, collectionsQuery } from './collectionsQuery'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { MissingTexts } from './MissingTexts'
import { Name } from './Name'
import { SortedRows } from './SortedRows'

/** The collections. Here staff sort them. The names of each one are on its own page. */
export function CollectionsPage() {
  const t = useTranslations()
  const list = useQuery(collectionsQuery)

  return (
    <FormPage
      back={{ to: '/content', name: t('Menu.content') }}
      title={t('Collections.title')}
      about={t('Collections.about')}
      asked={[list]}
      queryKey={collectionsQuery.queryKey}
      failed={t('List.failed')}
    >
      {(openAgain) =>
        list.data && (
          <>
            <Link to="/content/collections/new" className={link}>
              {t('Collections.add')}
            </Link>
            {list.data.collections.length === 0 ? (
              <p>{t('Collections.empty')}</p>
            ) : (
              <Form
                stored={list.data.collections}
                saving={collectionOrderSave}
                onDiscard={openAgain}
                className="max-w-2xl"
              >
                {(form) => <Rows {...form} mainLanguage={list.data.mainLanguage} />}
              </Form>
            )}
          </>
        )
      }
    </FormPage>
  )
}

const link = 'inline-flex min-h-11 items-center underline underline-offset-4'

function Rows(props: FormFields<Collection[]> & Pick<CollectionList, 'mainLanguage'>) {
  const { values: collections, change, mainLanguage } = props
  const reader = useLocale()
  const nameIn = ({ texts }: Collection, language: string) => texts.find((text) => text.language === language)?.name

  return (
    <SortedRows
      texts="Collections"
      rows={collections}
      nameOf={(collection) => nameIn(collection, reader) ?? nameIn(collection, mainLanguage) ?? ''}
      change={change}
    >
      {({ id, texts }, _, buttons) => (
        <div className="flex items-center gap-2">
          <div className="me-auto">
            <Link to="/content/collections/$id" params={{ id }} className={`${link} wrap-anywhere`}>
              <Name texts={texts} mainLanguage={mainLanguage} />
            </Link>
            <MissingTexts texts={texts} />
          </div>
          {buttons}
        </div>
      )}
    </SortedRows>
  )
}
