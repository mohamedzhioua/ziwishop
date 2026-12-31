import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { wrongFields } from '../lib/wrongFields'

interface Page {
  page: number
  size: number
  total: number
}

interface Props<Answer> {
  list: UseQueryResult<Answer>
  /** The address of the list, for the links to its other pages. */
  to: '/products' | '/products/low-stock' | '/orders' | '/customers' | '/customers/$id'
  /** What to say when the page that came has no rows. */
  empty?: string
  /** The table. */
  children: (answer: Answer) => ReactNode
}

/** Every list under its title: one line that says where it stands, the table, and the links to the other pages. */
export function List<Answer extends Page>({ list, to, empty, children }: Props<Answer>) {
  const t = useTranslations()
  const { data } = list
  // While the next page is on its way, `data` still holds the one before.
  const waits = list.isPending || list.isPlaceholderData
  // Stays true while it is asked again, so that the button stays and the keyboard keeps its place.
  const failed = list.isFetched && (waits || !data)
  const wrong = wrongFields(list.error)
  const pages = data ? Math.ceil(data.total / data.size) : 0
  // A page can be behind the last one, when what stood there is done or gone.
  const previous = data ? Math.max(1, Math.min(data.page - 1, pages)) : 1

  return (
    <>
      <div role="status" className="mt-2 text-ink-soft">
        {waits ? (
          t('List.loading')
        ) : !data ? (
          <>
            <p className="text-problem">{t('List.failed')}</p>
            {wrong.map(({ field, code }) => (
              <p key={field}>
                <code dir="ltr">{field}</code> – {t(`FieldCode.${code}`)}
              </p>
            ))}
          </>
        ) : (
          (empty ?? t('List.page', { page: data.page, pages }))
        )}
      </div>
      {failed && wrong.length === 0 && (
        <button
          type="button"
          onClick={() => void list.refetch()}
          className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
        >
          {t('List.tryAgain')}
        </button>
      )}
      {data && (empty === undefined || data.page > 1) && (
        <div className="mt-4 max-w-3xl text-sm">
          {empty === undefined && children(data)}
          <div className="mt-2 flex justify-between">
            {data.page > 1 && (
              <Link to={to} params={true} search={(now) => ({ ...now, page: previous })} className={link}>
                {t('List.previous')}
              </Link>
            )}
            {data.page < pages && (
              <Link
                to={to}
                params={true}
                search={(now) => ({ ...now, page: data.page + 1 })}
                className={`${link} ms-auto`}
              >
                {t('List.next')}
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  )
}

const link = 'flex min-h-11 items-center underline underline-offset-4'
