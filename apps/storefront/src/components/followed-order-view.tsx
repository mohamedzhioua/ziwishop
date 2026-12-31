'use client'

import type { FollowedOrder } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'next-intl'

import { CostList } from './bag-costs'
import { OrderLines, OrderNumber, ReturnRule, takeFocus } from './checkout-order'

/**
 * An order as it stands. The page can be in another language and another country than the purchase: the names keep theirs. Of the
 * address the API gives the town alone.
 */
export function FollowedOrderView({ order, onAnother }: { order: FollowedOrder; onAnother: () => void }) {
  const t = useTranslations('FollowOrder')
  const atCheckout = useTranslations('Checkout')
  const format = useFormatter()
  const { number, orderedAt, language, lines, costs, returnRule, town } = order
  const day = format.dateTime(new Date(orderedAt), {
    dateStyle: 'long',
    numberingSystem: 'latn',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  const isCancelled = order.state === 'cancelled'
  // With cash the money comes with the parcel. So of a paid order nobody can say that it is still to be sent.
  const state = !isCancelled && order.paymentState === 'paid' ? 'paid' : order.state

  return (
    <div className="grid gap-5">
      <h1 ref={takeFocus} tabIndex={-1} className="mt-4 text-h2">
        {atCheckout('yours')}
      </h1>
      <OrderNumber number={number}>{t('orderedOn', { day })}</OrderNumber>
      <div>
        <h2 className="text-h3">{t('state')}</h2>
        <p className="mt-1 text-pretty">{t(state)}</p>
      </div>
      <div>
        <OrderLines lines={lines} language={language} />
        <CostList
          bag={{
            pieces: lines.reduce((sum, { pieces }) => sum + pieces, 0),
            subtotal: costs.pieces,
            delivery: costs.delivery,
            total: costs.total,
          }}
        />
      </div>
      {/* Nothing of a cancelled order is sent, so nothing arrives and nothing can go back. */}
      {!isCancelled && (
        <>
          {returnRule && (
            <div>
              <ReturnRule {...returnRule} />
            </div>
          )}
          <div>
            <h2 className="font-text font-semibold">{t('town')}</h2>
            <p className="mt-1 wrap-anywhere">
              <bdi>{town}</bdi>
            </p>
            <p className="mt-1 text-small text-pretty text-muted">{t('townAlone')}</p>
          </div>
        </>
      )}
      <p>
        <button
          type="button"
          onClick={onAnother}
          className="cursor-pointer py-2.5 underline underline-offset-4 hover:text-accent"
        >
          {t('another')}
        </button>
      </p>
    </div>
  )
}
