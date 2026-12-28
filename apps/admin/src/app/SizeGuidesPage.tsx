import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { SizeGuide } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { FormPage } from './FormPage'
import { MissingTexts } from './MissingTexts'
import { Name } from './Name'
import { sizeGuidesQuery } from './sizeGuidesQuery'

/** The size guides, the newest first. Each one has a page of its own. */
export function SizeGuidesPage() {
  const t = useTranslations()
  const list = useQuery(sizeGuidesQuery)

  return (
    <FormPage
      back={{ to: '/content', name: t('Menu.content') }}
      title={t('SizeGuides.title')}
      about={t('SizeGuides.about')}
      asked={[list]}
      queryKey={sizeGuidesQuery.queryKey}
      failed={t('List.failed')}
    >
      {() =>
        list.data && (
          <>
            <Link to="/content/size-guides/new" className={link}>
              {t('SizeGuides.add')}
            </Link>
            {list.data.sizeGuides.length === 0 ? (
              <p>{t('SizeGuides.empty')}</p>
            ) : (
              <ul className="mt-2 max-w-2xl divide-y divide-line rounded border border-line bg-panel px-3">
                {list.data.sizeGuides.map((guide) => (
                  <li key={guide.id}>
                    <Link to="/content/size-guides/$id" params={{ id: guide.id }} className={`${link} wrap-anywhere`}>
                      <Name texts={guide.texts} mainLanguage={list.data.mainLanguage} />
                    </Link>
                    <MissingTexts texts={namesOf(guide)} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )
      }
    </FormPage>
  )
}

const link = 'inline-flex min-h-11 items-center underline underline-offset-4'

/** The names of a guide. One is missing too as long as a measure has no name in that language. */
const namesOf = ({ texts, measures }: SizeGuide) =>
  texts.map((text) => {
    const isWhole = measures.every((measure) => measure.texts.find(({ language }) => language === text.language)?.name)
    return isWhole ? text : { ...text, name: null }
  })
