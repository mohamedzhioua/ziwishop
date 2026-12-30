'use client'

import type { Bag } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'next-intl'

import { priceText } from '@/lib/price'

/** What the bag costs with its delivery, and whether one can buy it. The API has worked all of it out. */
export function BagCosts({ bag: { pieces, subtotal, delivery, total, noCheckout } }: { bag: Bag }) {
  const t = useTranslations('Bag')
  const format = useFormatter()

  return (
    <section aria-labelledby="costs" className="self-start">
      <h2 id="costs" className="text-h3">
        {t('costs')}
      </h2>
      {pieces === 0 ? (
        <p className="mt-3">{t('nothingToBuy')}</p>
      ) : (
        <dl className="mt-3">
          <Cost name={t('pieces', { count: pieces })} cost={priceText(format, subtotal)} />
          <Cost
            name={t('delivery')}
            cost={delivery ? (delivery.amount === 0 ? t('free') : priceText(format, delivery)) : t('notKnown')}
          />
          {total && <Cost name={t('total')} cost={priceText(format, total)} isTotal />}
        </dl>
      )}
      {/* The button to the checkout comes with its page (plan 03, slice 11). Until then nothing here leads nowhere. */}
      <div className="mt-4 border-t border-line pt-4 text-muted">
        {noCheckout.length > 0 ? (
          <>
            <p className="text-ink">{t('noCheckout')}</p>
            {noCheckout.map((reason) => (
              <p key={reason}>{t(reason)}</p>
            ))}
          </>
        ) : (
          <p>{t('notYet')}</p>
        )}
      </div>
    </section>
  )
}

function Cost({ name, cost, isTotal = false }: { name: string; cost: string; isTotal?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-4 py-1 ${isTotal ? 'mt-2 border-t border-line pt-3 text-lead font-semibold' : ''}`}
    >
      <dt>{name}</dt>
      <dd className="whitespace-nowrap">{cost}</dd>
    </div>
  )
}
