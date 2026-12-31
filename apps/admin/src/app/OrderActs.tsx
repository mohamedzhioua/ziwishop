import type { AdminOrder, OrderAct } from '@ziwishop/api-client'
import { useState, type ComponentProps } from 'react'
import { useTranslations } from 'use-intl'
import { ActAnswer } from './ActAnswer'
import { CancelQuestion } from './CancelQuestion'
import { LeaveQuestion } from './LeaveQuestion'
import { orderActs } from './ordersQuery'
import { OrderStand } from './OrderStand'
import { useOrdersAct } from './useOrdersAct'

interface Props {
  order: AdminOrder
  shown: ComponentProps<typeof ActAnswer>['shown']
}

/** Those that an order waits for have a sentence. To cancel, or to take money back, is never one of them. */
const isWaitedFor = (act: OrderAct | null) => act === 'confirm' || act === 'money-received'

/** Where an order stands, the one thing that comes next, and beside it what else can be done. The API says all three. */
export function OrderActs({ order, shown }: Props) {
  const t = useTranslations()
  const { act, send, leaving } = useOrdersAct()
  const [isAsking, setIsAsking] = useState(false)
  const { tabs, waits, paymentState, deliveryState, next } = order
  const isWorking = act.status === 'pending'
  const others = orderActs.filter((name) => name !== next && order.acts.includes(name))

  const button = (name: OrderAct, look: string) => (
    <button
      key={name}
      type="button"
      aria-disabled={isWorking}
      // Once it is done, another button stands here. The second click of a double click is not meant for that one.
      onClick={({ detail }) => {
        if (isWorking || detail > 1) return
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
      {isWaitedFor(next) && <p className="mt-4">{t(`Order.next.${next}`)}</p>}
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

const panel = 'rounded border border-line bg-panel p-4'
