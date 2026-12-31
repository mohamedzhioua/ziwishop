import type { AdminOrder } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { priceText } from '../lib/price'

const head = 'pb-2 font-normal'
const cell = 'py-2'

/** What was bought, with the names and prices of that moment, all it costs, and what the buyer was told about a return. */
export function OrderBought({ order: { lines, costs, returnRule } }: { order: AdminOrder }) {
  const t = useTranslations()
  const format = useFormatter()

  return (
    <>
      <section aria-labelledby="order-bought" className="min-w-0 rounded border border-line bg-panel p-4">
        <h2 id="order-bought" className="font-semibold">
          {t('Order.bought')}
        </h2>
        <table aria-labelledby="order-bought" className="mt-2 w-full text-sm">
          <thead className="text-ink-soft">
            <tr>
              <th scope="col" className={`${head} text-start`}>
                {t('Order.product')}
              </th>
              <th scope="col" className={`${head} ps-3 text-end`}>
                {t('Order.quantity')}
              </th>
              <th scope="col" className={`${head} ps-3 text-end`}>
                {t('Order.price')}
              </th>
            </tr>
          </thead>
          <tbody className="align-top">
            {/* The names are in the main language, which can be read the other way than the page. */}
            {lines.map(({ name, colour, size, pieces, price }, at) => (
              <tr key={at} className="border-t border-line">
                <th scope="row" className={`${cell} text-start font-normal wrap-anywhere`}>
                  <span className="block font-medium">
                    <bdi>{name}</bdi>
                  </span>{' '}
                  <span className="block text-ink-soft">
                    <bdi>
                      {colour} – {size}
                    </bdi>
                  </span>
                </th>
                <td className={`${cell} ps-3 text-end tabular-nums`}>{piecesText(format, pieces)}</td>
                <td className={`${cell} ps-3 text-end whitespace-nowrap tabular-nums`}>{priceText(format, price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-line pt-3 text-sm">
          <dt className="text-ink-soft">{t('Order.pieces')}</dt>
          <dd className="text-end tabular-nums">{priceText(format, costs.pieces)}</dd>
          <dt className="text-ink-soft">{t('Order.delivery')}</dt>
          <dd className="text-end tabular-nums">{priceText(format, costs.delivery)}</dd>
          <dt className="font-semibold">{t('Orders.total')}</dt>
          <dd className="text-end font-semibold tabular-nums">{priceText(format, costs.total)}</dd>
        </dl>
      </section>
      <section aria-labelledby="order-return" className="rounded border border-line bg-panel p-4 text-sm">
        <h2 id="order-return" className="text-base font-semibold">
          {t('Order.return')}
        </h2>{' '}
        {returnRule === null ? (
          <p className="mt-2">{t('Order.noRule')}</p>
        ) : (
          <>
            <p className="mt-2">{t('Order.returnDays', { days: returnRule.days })}</p>{' '}
            <p>
              {returnRule.fee.amount === 0
                ? t('Order.returnFree')
                : t('Order.returnFee', { fee: priceText(format, returnRule.fee) })}
            </p>
          </>
        )}
      </section>
    </>
  )
}
