import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { changeText, piecesText } from '../lib/pieces'
import { historyQuery } from './stockQuery'

interface Props {
  variantId: string
  /** The ids of what names the variant on the page. */
  labels: string
  /** The same names, for the window. */
  children: ReactNode
}

/** The button that opens what happened to the pieces of one variant. */
export function StockHistory({ variantId, labels, children }: Props) {
  const t = useTranslations('Stock')
  const [isOpen, setIsOpen] = useState(false)
  const id = `history-${variantId}`

  return (
    <>
      <button
        id={id}
        type="button"
        aria-labelledby={`${id} ${labels}`}
        onClick={() => setIsOpen(true)}
        className="min-h-11 text-sm underline underline-offset-4"
      >
        {t('history')}
      </button>
      {isOpen && (
        <HistoryWindow variantId={variantId} onClose={() => setIsOpen(false)}>
          {children}
        </HistoryWindow>
      )}
    </>
  )
}

const cell = 'py-2 ps-3 first:ps-0'

function HistoryWindow({ variantId, children, onClose }: Omit<Props, 'labels'> & { onClose: () => void }) {
  const t = useTranslations()
  const format = useFormatter()
  const [page, setPage] = useState(1)
  const asked = useQuery(historyQuery(variantId, page))
  const { data } = asked
  // While the next page is on its way, `data` still holds the one before.
  const waits = asked.isPending || asked.isPlaceholderData
  const pages = data ? Math.ceil(data.total / data.size) : 0
  const title = `history-title-${variantId}`
  const dialog = useRef<HTMLDialogElement>(null)

  // Opened in this way it stands in front of everything, Escape closes it, and the keyboard goes back to its button.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onClose={onClose}
      className="m-auto w-[min(32rem,100%-2rem)] rounded border border-line bg-panel p-4 text-start text-ink backdrop:bg-ink/40 md:p-6"
    >
      <div className="flex items-start gap-3">
        <h2 id={title} className="me-auto font-semibold wrap-anywhere">
          {t('Stock.history')}
          <span className="block font-normal">{children}</span>
        </h2>
        <button type="button" onClick={() => dialog.current?.close()} className={button}>
          {t('Stock.close')}
        </button>
      </div>
      <div role="status" className="mt-2 text-sm text-ink-soft">
        {waits ? (
          t('List.loading')
        ) : !data ? (
          <p className="text-problem">{t('List.failed')}</p>
        ) : data.total === 0 ? (
          t('Stock.empty')
        ) : (
          t('List.page', { page: data.page, pages })
        )}
      </div>
      {/* Stays while it is asked again, so that the keyboard keeps its place. */}
      {asked.isFetched && (waits || !data) && (
        <button type="button" onClick={() => void asked.refetch()} className={`mt-3 ${button}`}>
          {t('List.tryAgain')}
        </button>
      )}
      {data && data.total > 0 && (
        <table aria-labelledby={title} className="mt-2 w-full text-sm">
          <thead className="text-ink-soft">
            <tr>
              <th scope="col" className={`${cell} text-start font-normal`}>
                {t('Stock.day')}
              </th>
              <th scope="col" className={`${cell} text-start font-normal`}>
                {t('Stock.event')}
              </th>
              <th scope="col" className={`${cell} text-end font-normal`}>
                {t('Stock.change')}
              </th>
              <th scope="col" className={`${cell} text-end font-normal`}>
                {t('Stock.piecesAfter')}
              </th>
            </tr>
          </thead>
          <tbody className="align-top">
            {data.lines.map(({ moment, reason, change, piecesAfter }, at) => (
              <tr key={at} className="border-t border-line">
                {/* On a phone the time stands under the day, and neither of them breaks. */}
                <td className={`${cell} *:whitespace-nowrap`}>
                  <span>{format.dateTime(new Date(moment), { dateStyle: 'medium', numberingSystem: 'latn' })}</span>{' '}
                  <span>{format.dateTime(new Date(moment), { timeStyle: 'short', numberingSystem: 'latn' })}</span>
                </td>
                <td className={cell}>{t(`Stock.${reason}`)}</td>
                <td className={`${cell} text-end tabular-nums`}>{changeText(format, change)}</td>
                <td className={`${cell} text-end tabular-nums`}>{piecesText(format, piecesAfter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {pages > 1 && (
        <div className="mt-2 flex justify-between">
          {/* Both stay on the first and on the last page, so that the keyboard keeps its place. */}
          <button
            type="button"
            aria-disabled={page === 1}
            onClick={() => setPage(Math.max(page - 1, 1))}
            className={turn}
          >
            {t('List.previous')}
          </button>
          <button
            type="button"
            aria-disabled={page === pages}
            onClick={() => setPage(Math.min(page + 1, pages))}
            className={turn}
          >
            {t('List.next')}
          </button>
        </div>
      )}
    </dialog>
  )
}

const button = 'min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-page'
const turn = 'min-h-11 text-sm underline underline-offset-4 aria-disabled:text-line aria-disabled:no-underline'
