import { useQuery } from '@tanstack/react-query'
import type { AdminOrder, OrderNote } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { Moment } from './Moment'
import { notesQuery } from './notesQuery'
import { WriteNote } from './WriteNote'

/** What staff wrote about an order, the newest first, and the place to write: for themselves, or to the customer. */
export function OrderNotes({ order }: { order: AdminOrder }) {
  const t = useTranslations()
  const asked = useQuery(notesQuery(order.id))
  const { data } = asked

  return (
    <section aria-labelledby="order-notes" className="min-w-0 rounded border border-line bg-panel p-4">
      <h2 id="order-notes" className="font-semibold">
        {t('Notes.title')}
      </h2>
      <WriteNote order={order} />
      <div role="status" className="mt-4 border-t border-line pt-3 text-sm text-ink-soft empty:hidden">
        {asked.isPending ? (
          t('List.loading')
        ) : asked.isError ? (
          <p className="text-problem">{t(data ? 'Notes.notReadAgain' : 'Notes.failed')}</p>
        ) : (
          data?.notes.length === 0 && t('Notes.none')
        )}
      </div>
      {/* Stays while it is asked again, so that the keyboard keeps its place. */}
      {asked.isError && (
        <button
          type="button"
          onClick={() => void asked.refetch()}
          className="mt-2 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-page"
        >
          {t('List.tryAgain')}
        </button>
      )}
      {data && data.notes.length > 0 && (
        <ol aria-labelledby="order-notes" className="mt-4 text-sm">
          {data.notes.map((note) => (
            <Note key={note.id} note={note} />
          ))}
        </ol>
      )}
    </section>
  )
}

/** Its kind stands first, in words. What staff typed is closed off: it can be in any language. */
function Note({ note: { writtenAt, text, email } }: { note: OrderNote }) {
  const t = useTranslations('Notes')

  return (
    <li className="border-t border-line py-3">
      <p className="flex flex-wrap justify-between gap-x-3">
        <span className="font-medium">{t(email ? 'customer' : 'staff')}</span>{' '}
        <span className="text-ink-soft">
          <Moment at={writtenAt} />
        </span>
      </p>{' '}
      <p className="mt-1 wrap-anywhere">
        <bdi className="whitespace-pre-line">{text}</bdi>
      </p>
      {email && (
        <>
          {' '}
          <p className={`mt-1 ${looks[email.state]}`}>
            {t(`email.${email.state}`)}
            {email.moment !== null && (
              <>
                {' '}
                <span className="text-ink-soft">
                  <Moment at={email.moment} />
                </span>
              </>
            )}
          </p>
        </>
      )}
    </li>
  )
}

const looks = { waiting: 'text-waiting', sent: 'text-ok', 'given-up': 'text-problem' }
