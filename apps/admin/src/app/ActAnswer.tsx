import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import type { OrdersActedOn } from '@ziwishop/api-client'
import { useEffect, useRef } from 'react'
import { useTranslations } from 'use-intl'
import type { OrdersToAct } from './ordersQuery'

interface Props {
  act: Pick<UseMutationResult<OrdersActedOn, Error, OrdersToAct>, 'status' | 'data' | 'variables'>
  /** What the page shows. It is read again after each act, and each minute. */
  shown: Pick<UseQueryResult, 'isRefetchError' | 'refetch'>
  /** The page of one order: nothing is said there of a list, or of those that were chosen. */
  isOne?: boolean
  /** How much can still be pressed. A button that goes takes the keyboard with it. */
  left: number
}

/** What became of an act on orders, and, also without one, that the page could not be read again. */
export function ActAnswer({ act: { status, data, variables }, shown, isOne = false, left }: Props) {
  const t = useTranslations()
  const line = useRef<HTMLDivElement>(null)
  // Read at every drawing: Query draws the page again only for what it has seen used.
  const { isRefetchError: isOld, refetch } = shown
  const isDone = status === 'success' || status === 'error'

  // The button that was pressed goes away. Then the keyboard goes on from what was said.
  useEffect(() => {
    if (isDone && document.activeElement === document.body) line.current?.focus()
  }, [isDone, left])

  return (
    <>
      <div ref={line} role="status" tabIndex={-1}>
        {status === 'pending' && <p className="text-ink-soft">{t('Orders.working')}</p>}
        {status === 'error' && isOne && <p className="text-problem">{t('Order.notCertain')}</p>}
        {status === 'error' && !isOne && variables && (
          <>
            <p id="not-certain" className="text-problem">
              {t('Orders.notCertain')}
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
        {isOld && <p className="text-problem">{t(isOne ? 'Order.notReadAgain' : 'Orders.notReadAgain')}</p>}
      </div>
      {isOld && (
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-2 min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel"
        >
          {t('List.tryAgain')}
        </button>
      )}
    </>
  )
}

/** As many as were chosen. It moves by itself, so that the list above keeps its room. */
const numbers = 'mb-2 max-h-36 overflow-y-auto text-sm'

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
