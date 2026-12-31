import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { wrongFields } from '../lib/wrongFields'

interface Props<Answer> {
  id: string
  title: string
  asked: UseQueryResult<Answer>
  /** Stays on the screen whatever the answer is. */
  head?: ReactNode
  children: (answer: Answer) => ReactNode
}

/** A part of Home. Each one asks for itself: when one cannot be loaded, the other still says what it knows. */
export function HomePart<Answer>({ id, title, asked, head, children }: Props<Answer>) {
  const t = useTranslations()
  const { data } = asked
  // Only the country in the address can be refused.
  const isRefused = wrongFields(asked.error).length > 0

  return (
    <section aria-labelledby={id} className="rounded border border-line bg-panel p-4">
      <h2 id={id} className="font-semibold">
        {title}
      </h2>
      {head}
      <div role="status" className="mt-3 text-sm text-ink-soft empty:hidden">
        {asked.isPending
          ? t('List.loading')
          : asked.isError && (
              <p className="text-problem">
                {t(isRefused ? 'Home.unknownCountry' : data ? 'Home.notReadAgain' : 'Home.failed')}
              </p>
            )}
      </div>
      {asked.isError && !isRefused && (
        <button
          type="button"
          onClick={() => void asked.refetch()}
          className="mt-2 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-page"
        >
          {t('List.tryAgain')}
        </button>
      )}
      {data && children(data)}
    </section>
  )
}
