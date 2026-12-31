'use client'

import type { Bag } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'next-intl'

import { Link } from '@/i18n/navigation'
import { priceText } from '@/lib/price'

/**
 * What the bag costs with its delivery, and the way to the checkout, or why there is none. The API has worked all of it out. It
 * holds all pieces of a bag or none, so a line that cannot be bought has to go first.
 */
export function BagCosts({ bag }: { bag: Bag }) {
  const t = useTranslations('Bag')
  const { lines, pieces, noCheckout } = bag

  return (
    <section aria-labelledby="costs" className="self-start">
      <h2 id="costs" className="text-h3">
        {t('costs')}
      </h2>
      {pieces === 0 ? <p className="mt-3">{t('nothingToBuy')}</p> : <CostList bag={bag} />}
      {noCheckout.length > 0 ? (
        <div className="mt-4 border-t border-line pt-4 text-muted">
          <p className="text-ink">{t('noCheckout')}</p>
          {noCheckout.map((reason) => (
            <p key={reason}>{t(reason)}</p>
          ))}
        </div>
      ) : lines.every(({ problem }) => problem === null) ? (
        <Link
          href="/checkout"
          className="mt-4 grid min-h-12 place-content-center bg-accent px-6 py-3 text-center text-on-accent hover:underline"
        >
          {t('toCheckout')}
        </Link>
      ) : (
        pieces > 0 && <p className="mt-4 border-t border-line pt-4">{t('inTheWay')}</p>
      )}
    </section>
  )
}

/** The pieces, the delivery and both together. */
export function CostList({
  bag: { pieces, subtotal, delivery, total },
}: {
  bag: Pick<Bag, 'pieces' | 'subtotal' | 'delivery' | 'total'>
}) {
  const t = useTranslations('Bag')
  const format = useFormatter()

  return (
    <dl className="mt-3">
      <Cost name={t('pieces', { count: pieces })} cost={priceText(format, subtotal)} />
      <Cost
        name={t('delivery')}
        cost={delivery ? (delivery.amount === 0 ? t('free') : priceText(format, delivery)) : t('notKnown')}
      />
      {total && <Cost name={t('total')} cost={priceText(format, total)} isTotal />}
    </dl>
  )
}

export function Cost({ name, cost, isTotal = false }: { name: string; cost: string; isTotal?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-4 py-1 ${isTotal ? 'mt-2 border-t border-line pt-3 text-lead font-semibold' : ''}`}
    >
      <dt>{name}</dt>
      <dd className="whitespace-nowrap">{cost}</dd>
    </div>
  )
}
