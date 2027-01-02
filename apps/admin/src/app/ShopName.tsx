import { useTranslations } from 'use-intl'
import { shopHere } from '../lib/shop'

/** Which shop this page shows. Its address stands here until a shop has a name (slice 6 of plan 12). */
export function ShopName({ className }: { className: string }) {
  const t = useTranslations('Shell')

  return (
    <p className={`wrap-anywhere ${className}`}>
      <span className="text-sm text-ink-soft">{t('shop')}</span>{' '}
      <bdi dir="ltr" className="font-semibold">
        {shopHere()}
      </bdi>
    </p>
  )
}
