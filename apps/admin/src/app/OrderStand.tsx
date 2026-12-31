import type { ListedOrder } from '@ziwishop/api-client'
import { useTranslations } from 'use-intl'

/** What an order waits for, for how long already, or that it is cancelled: a line for each, in the list and on its own page. */
export function OrderStand({ tabs, waits }: Pick<ListedOrder, 'tabs' | 'waits'>) {
  const t = useTranslations('Orders')

  return (
    <>
      {tabs.includes('to-confirm') && <span className="text-waiting">{t('is.to-confirm')}</span>}{' '}
      {waits !== null && (
        <span className="whitespace-nowrap text-waiting">
          <Waits minutes={waits} />
        </span>
      )}{' '}
      {tabs.includes('to-send') && <span>{t('is.to-send')}</span>}{' '}
      {tabs.includes('cancelled') && <span>{t('is.cancelled')}</span>}
    </>
  )
}

const HOUR = 60
const DAY = 24 * HOUR

/** For how long a buyer has waited for the call, in the largest whole part: 185 minutes are 3 hours. */
function Waits({ minutes }: { minutes: number }) {
  const t = useTranslations('Orders.waits')
  if (minutes < HOUR) return t('minutes', { count: minutes })
  if (minutes < DAY) return t('hours', { count: Math.floor(minutes / HOUR) })
  return t('days', { count: Math.floor(minutes / DAY) })
}
