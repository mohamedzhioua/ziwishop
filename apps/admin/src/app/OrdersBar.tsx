import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import type { ListedOrder, OrderAct, OrdersActedOn } from '@ziwishop/api-client'
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'use-intl'
import { CancelQuestion } from './CancelQuestion'
import type { OrdersToAct } from './ordersQuery'

/** In the order of an order's life. What nobody can take back comes last. */
const acts = ['confirm', 'money-received', 'money-taken-back', 'cancel'] as const satisfies OrderAct[]

interface Props {
  act: Pick<UseMutationResult<OrdersActedOn, Error, OrdersToAct>, 'status' | 'data' | 'variables'>
  /** Read again after each act. */
  list: Pick<UseQueryResult, 'isRefetchError' | 'refetch'>
  /** Which page of which tab this is. */
  place: string
  chosen: ListedOrder[]
  onAct: (what: OrdersToAct) => void
}

/**
 * The end of the list: what can be done to the orders that are chosen, and what became of it. It stays in sight on a long page. An
 * act is there when the API allows it for one of them. The others are sent too, and the answer says why not.
 */
export function OrdersBar({ act: { status, data, variables }, list, place, chosen, onAct }: Props) {
  const t = useTranslations('Orders')
  const lists = useTranslations('List')
  const line = useRef<HTMLDivElement>(null)
  const isWorking = status === 'pending'
  const count = chosen.length
  const isDone = status === 'success' || status === 'error'
  const isOld = isDone && list.isRefetchError

  // The button that was pressed goes away with what was chosen. Then the keyboard goes on from what was said.
  useEffect(() => {
    if (isDone && document.activeElement === document.body) line.current?.focus()
  }, [isDone, count])

  return (
    <div
      className={`sticky bottom-0 mt-4 max-w-3xl bg-page ${count > 0 || status !== 'idle' ? 'border-t border-line py-3' : ''}`}
    >
      <div ref={line} role="status" tabIndex={-1}>
        {isWorking && <p className="text-ink-soft">{t('working')}</p>}
        {status === 'error' && variables && (
          <>
            <p id="not-certain" className="text-problem">
              {t('notCertain')}
            </p>
            <ul aria-labelledby="not-certain" className={`${numbers} flex flex-wrap gap-x-3`}>
              {variables.orders.map(({ id, number }) => (
                <li key={id} dir="ltr" className="font-medium">
                  {number}
                </li>
              ))}
            </ul>
          </>
        )}
        {status === 'success' && <Outcome sent={variables} answer={data!} />}
        {isOld && <p className="text-problem">{t('notReadAgain')}</p>}
      </div>
      {isOld && (
        <button type="button" onClick={() => void list.refetch()} className={`mt-2 ${button}`}>
          {lists('tryAgain')}
        </button>
      )}
      {/* A question belongs to the page on which it was asked. */}
      <Acts key={place} chosen={chosen} isWorking={isWorking} onAct={onAct} />
    </div>
  )
}

const button = 'min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel aria-disabled:opacity-60'
/** As many as were chosen. It moves by itself, so that the list above keeps its room. */
const numbers = 'mb-2 max-h-36 overflow-y-auto text-sm'

/** What can be done to those that are chosen, and the question before a cancel. */
function Acts({ chosen, isWorking, onAct }: Pick<Props, 'chosen' | 'onAct'> & { isWorking: boolean }) {
  const t = useTranslations('Orders')
  /** The orders that the question is about. The list may be read again while it is open. */
  const [asking, setAsking] = useState<ListedOrder[]>()
  const count = chosen.length

  return (
    <>
      {count > 0 && (
        <>
          <p className="text-sm">{t('chosen', { count })}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {acts
              .filter((act) => chosen.some((order) => order.acts.includes(act)))
              .map((act) => (
                <button
                  key={act}
                  type="button"
                  aria-disabled={isWorking}
                  onClick={() => {
                    if (isWorking) return
                    if (act === 'cancel') setAsking(chosen)
                    else onAct({ act, orders: chosen })
                  }}
                  className={button}
                >
                  {t(`act.${act}`, { count })}
                </button>
              ))}
          </div>
        </>
      )}
      {asking && (
        <CancelQuestion
          count={asking.length}
          onClose={(reason) => {
            setAsking(undefined)
            if (reason) onAct({ act: 'cancel', reason, orders: asking })
          }}
        />
      )}
    </>
  )
}

/** To how many it was done, and each of the others with its reason. They may stand on another tab by now, so it names them. */
function Outcome({ sent, answer: { done, refused } }: { sent?: OrdersToAct; answer: OrdersActedOn }) {
  const t = useTranslations('Orders')
  if (!sent) return null

  return (
    <>
      <p>{t(`done.${sent.act}`, { count: done.length })}</p>
      {refused.length > 0 && (
        <>
          <p id="not-done" className="mt-1">
            {t('notDone')}
          </p>
          <ul aria-labelledby="not-done" className={numbers}>
            {refused.map(({ id, why }) => (
              <li key={id}>
                <span dir="ltr" className="font-medium">
                  {sent.orders.find((order) => order.id === id)?.number}
                </span>{' '}
                <span className="text-problem">
                  {sent.act === 'cancel' && why === 'is-paid' ? t('paidFirst') : t(`why.${why}`)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
