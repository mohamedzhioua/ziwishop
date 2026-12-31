import { useQueryClient } from '@tanstack/react-query'
import type { AdminOrder, OrderAct } from '@ziwishop/api-client'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { useTranslations } from 'use-intl'
import { ActAnswer } from './ActAnswer'
import { CancelQuestion } from './CancelQuestion'
import { LeaveQuestion } from './LeaveQuestion'
import { orderQuery } from './orderQuery'
import { orderActs } from './ordersQuery'
import { OrderStand } from './OrderStand'
import { useOrdersAct } from './useOrdersAct'

interface Props {
  order: AdminOrder
  shown: ComponentProps<typeof ActAnswer>['shown']
}

/** Those that an order waits for have a sentence. To cancel, or to take money back, is never one of them. */
const isWaitedFor = (act: OrderAct | null) => act === 'confirm' || act === 'money-received'

/**
 * How long no press counts after the buttons have changed, in milliseconds. The slowest double click that Windows can be set to
 * takes 900, and somebody who was about to press sees within that time that another button stands there.
 */
const SETTLES = 1000

/** Where an order stands, the one thing that comes next, and beside it what else can be done. The API says all three. */
export function OrderActs({ order, shown }: Props) {
  const t = useTranslations()
  const { act, send, leaving } = useOrdersAct()
  const [isAsking, setIsAsking] = useState(false)
  const { tabs, waits, paymentState, deliveryState, next } = order
  const others = orderActs.filter((name) => name !== next && order.acts.includes(name))
  const isNew = useIsNew([next, ...others].join(' '))
  // A press now would be meant for the button that stood here before.
  const isAsleep = act.status === 'pending' || isNew
  useForgetsRefusal(act, order, shown.isRefetchError)
  const cannotCall = next === 'confirm' && !order.address?.phone

  const button = (name: OrderAct, look: string) => (
    <button
      key={name}
      type="button"
      aria-disabled={isAsleep}
      onClick={() => {
        if (isAsleep) return
        if (name === 'cancel') setIsAsking(true)
        else send({ act: name, orders: [order] })
      }}
      className={`min-h-11 rounded border px-4 text-sm font-medium aria-disabled:opacity-60 ${look}`}
    >
      {t(`Orders.act.${name}`, { count: 1 })}
    </button>
  )

  return (
    <section aria-labelledby="order-stand" className={panel}>
      <h2 id="order-stand" className="font-semibold">
        {t('Order.stand')}
      </h2>{' '}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        {tabs.length > 0 && (
          <>
            <dt className="text-ink-soft">{t('Order.order')}</dt>
            <dd className="flex flex-wrap gap-x-3">
              <OrderStand tabs={tabs} waits={waits} />
            </dd>
          </>
        )}
        <dt className="text-ink-soft">{t('Order.payment')}</dt>
        <dd className={paymentState === 'paid' ? 'text-ok' : ''}>{t(`Orders.payment.${paymentState}`)}</dd>
        <dt className="text-ink-soft">{t('Order.delivery')}</dt>
        <dd>{t(`Order.deliveryState.${deliveryState}`)}</dd>
      </dl>
      {isWaitedFor(next) && <p className="mt-4">{t(cannotCall ? 'Order.nextNoPhone' : `Order.next.${next}`)}</p>}
      {(next !== null || others.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {next && button(next, 'w-full border-ink bg-ink text-panel sm:w-auto')}
          {others.map((name) => button(name, 'border-line hover:bg-page'))}
        </div>
      )}
      <div className={act.status === 'idle' && !shown.isRefetchError ? '' : 'mt-3'}>
        <ActAnswer act={act} shown={shown} isOne left={order.acts.length} />
      </div>
      {isAsking && (
        <CancelQuestion
          count={1}
          onClose={(reason) => {
            setIsAsking(false)
            if (reason) send({ act: 'cancel', reason, orders: [order] })
          }}
        />
      )}
      {leaving && <LeaveQuestion question={t('Order.leaving')} onStay={leaving.reset} onLeave={leaving.proceed} />}
    </section>
  )
}

/** True for a moment after `what` has changed, from the first drawing on. */
function useIsNew(what: string) {
  const [last, setLast] = useState(what)
  const [isNew, setIsNew] = useState(false)
  if (last !== what) {
    setLast(what)
    setIsNew(true)
  }
  useEffect(() => {
    if (!isNew) return
    const timer = setTimeout(() => setIsNew(false), SETTLES)
    return () => clearTimeout(timer)
  }, [isNew, what])
  return isNew
}

const stateOf = ({ tabs, paymentState, deliveryState, acts }: AdminOrder) =>
  [...tabs, paymentState, deliveryState, ...acts].join(' ')

/**
 * Why nothing was done belongs to how the order stood then. The first reading after a refusal shows that, so the reason stays with
 * it. Once a later one brings another state, the reason would contradict it, and goes.
 */
function useForgetsRefusal(
  { data, reset }: ReturnType<typeof useOrdersAct>['act'],
  order: AdminOrder,
  isRefetchError: boolean,
) {
  const client = useQueryClient()
  const isRefused = data !== undefined && data.refused.length > 0
  const then = useRef<string>(undefined)
  useEffect(() => {
    if (!isRefused) {
      then.current = undefined
      return
    }
    // Not `order`: a refusal is drawn once before the reading that came with it. Here that one is already.
    const read = client.getQueryState(orderQuery(order.id).queryKey)
    if (read?.status !== 'success' || !read.data) return
    const now = stateOf(read.data)
    then.current ??= now
    if (then.current !== now) reset()
    // Each reading changes one of the last two when it brings something new.
  }, [isRefused, client, reset, order, isRefetchError])
}

const panel = 'rounded border border-line bg-panel p-4'
