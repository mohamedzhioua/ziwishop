import type { ShopProduct } from '@ziwishop/api-client'
import { getFormatter, getTranslations } from 'next-intl/server'

import { priceText } from '@/lib/price'

import { Fact } from './product-facts'

/** What a delivery and a return cost in the country of the page. While staff have not said so, nothing stands here. */
export async function DeliveryAndReturns({ delivery, returnRule }: Pick<ShopProduct, 'delivery' | 'returnRule'>) {
  if (!delivery && !returnRule) return
  const t = await getTranslations()
  const format = await getFormatter()

  const costOf = ({ cost, freeFrom }: NonNullable<typeof delivery>) => {
    if (cost.amount === 0) return t('DeliveryAndReturns.alwaysFree')
    if (!freeFrom) return priceText(format, cost)
    return t('DeliveryAndReturns.freeFrom', { cost: priceText(format, cost), amount: priceText(format, freeFrom) })
  }

  return (
    <section className="mt-6">
      <h2 className="font-text text-body">{t('DeliveryAndReturns.title')}</h2>
      <dl className="mt-3">
        {delivery && <Fact title={t('Bag.delivery')}>{costOf(delivery)}</Fact>}
        {returnRule && (
          <Fact title={t('DeliveryAndReturns.returns')}>
            {returnRule.fee.amount === 0
              ? t('DeliveryAndReturns.returnFree', { days: returnRule.days })
              : t('DeliveryAndReturns.returnFee', { days: returnRule.days, fee: priceText(format, returnRule.fee) })}
          </Fact>
        )}
      </dl>
    </section>
  )
}
