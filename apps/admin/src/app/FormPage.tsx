import { useQueryClient, type QueryKey, type UseQueryResult } from '@tanstack/react-query'
import { Link, type LinkProps } from '@tanstack/react-router'
import { Fragment, useState, type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

interface Props {
  /** The page from which people come to this one, and its name. When nothing is given: the products. */
  back?: { to: LinkProps['to']; name: string }
  title: ReactNode
  /** One sentence under the title. */
  about?: string
  /** What the page asked the API. The form needs every answer. */
  asked: Pick<UseQueryResult, 'data' | 'isPending' | 'isFetched' | 'refetch'>[]
  /** Where the answer is kept that the form changes. */
  queryKey: QueryKey
  /** What to say when an answer does not come. */
  failed: string
  /** The form, once the answers are there. `openAgain` throws away what was typed and opens what the API holds now. */
  children: (openAgain: () => void) => ReactNode
}

/** The page around a form: the way back, the title, and one line that says that it waits or that it failed. */
export function FormPage({ back, title, about, asked, queryKey, failed, children }: Props) {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const [opened, setOpened] = useState(1)
  const complete = asked.every(({ data }) => data)

  /** A new form with what the API says now. The old one goes away with everything that was typed. */
  function openAgain() {
    setOpened(opened + 1)
    void queryClient.resetQueries({ queryKey })
    // The button that was pressed is gone too. The keyboard begins again at the title.
    document.querySelector('h1')?.focus()
  }

  return (
    <>
      <Link to={back?.to ?? '/products'} className="inline-flex min-h-11 items-center gap-2">
        <span aria-hidden className="rtl:-scale-x-100">
          ←
        </span>
        <span className="underline underline-offset-4">{back?.name ?? t('Menu.products')}</span>
      </Link>
      <h1 tabIndex={-1} className="text-xl font-semibold wrap-anywhere">
        {title}
      </h1>
      {about && <p className="mt-2 max-w-2xl text-ink-soft">{about}</p>}
      <div role="status" className="mt-2 text-ink-soft">
        {asked.some(({ isPending }) => isPending)
          ? t('List.loading')
          : !complete && <p className="text-problem">{failed}</p>}
      </div>
      {/* Stays while it is asked again, so that the keyboard keeps its place. */}
      {!complete && asked.every(({ isFetched }) => isFetched) && (
        <button
          type="button"
          onClick={() => asked.forEach(({ refetch }) => void refetch())}
          className="mt-3 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
        >
          {t('List.tryAgain')}
        </button>
      )}
      <Fragment key={opened}>{children(openAgain)}</Fragment>
    </>
  )
}
