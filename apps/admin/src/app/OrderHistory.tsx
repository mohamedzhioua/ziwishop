import type { AdminOrder } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'
import { Moment } from './Moment'

/** Everything that happened to an order, the newest first: what staff did, and what became of its e-mail. */
export function OrderHistory({ order: { history, cancelReason } }: { order: AdminOrder }) {
  const t = useTranslations()

  return (
    <section aria-labelledby="order-history" className="rounded border border-line bg-panel p-4">
      <h2 id="order-history" className="font-semibold">
        {t('Order.history')}
      </h2>
      <ol className="mt-2 text-sm">
        {history.map(({ event, moment }, at) => (
          <li key={at} className="flex flex-wrap justify-between gap-x-3 border-line py-2 not-first:border-t">
            <span className={event === 'mail-given-up' ? 'text-problem' : ''}>{t(`Order.event.${event}`)}</span>{' '}
            <span className="text-ink-soft">
              <Moment at={moment} />
            </span>
            {/* An order is cancelled once, so the reason of the order is that of this line. */}
            {event === 'cancelled' && cancelReason && (
              <>
                {' '}
                <span className="w-full text-ink-soft">{t(`Orders.reasons.${cancelReason}`)}</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
