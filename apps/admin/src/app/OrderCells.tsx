import { Link } from '@tanstack/react-router'
import type { ListedOrder } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { priceText } from '../lib/price'
import { OrderStand } from './OrderStand'

// What the cells of an order say, in the list of orders and on the page of a customer.

/** Its number, which leads to its page, and when it was made. */
export function OrderNumber({ order: { id, number, orderedAt } }: { order: ListedOrder }) {
  const format = useFormatter()
  const moment = new Date(orderedAt)

  return (
    <>
      {/* Larger than it looks, so that a finger finds it. The line stays as high as it was. */}
      <Link
        id={`order-${id}`}
        to="/orders/$id"
        params={{ id }}
        dir="ltr"
        className="-my-3 inline-block w-fit py-3 font-medium whitespace-nowrap underline underline-offset-4"
      >
        {number}
      </Link>{' '}
      <span className="text-ink-soft *:whitespace-nowrap">
        <span>{format.dateTime(moment, { dateStyle: 'medium', numberingSystem: 'latn' })}</span>{' '}
        <span>{format.dateTime(moment, { timeStyle: 'short', numberingSystem: 'latn' })}</span>
      </span>
    </>
  )
}

/** What it waits for, and whether it is paid. */
export function OrderStates({ order: { tabs, waits, paymentState } }: { order: ListedOrder }) {
  const t = useTranslations('Orders.payment')

  return (
    <>
      <OrderStand tabs={tabs} waits={waits} />{' '}
      <span className={paymentState === 'paid' ? 'text-ok' : 'text-ink-soft'}>{t(paymentState)}</span>
    </>
  )
}

/** What it costs, and how many pieces it has. */
export function OrderTotal({ order: { total, pieces } }: { order: ListedOrder }) {
  const t = useTranslations('Orders')
  const format = useFormatter()

  return (
    <>
      <span className="whitespace-nowrap">{priceText(format, total)}</span>{' '}
      <span className="block text-ink-soft">{t('pieces', { count: pieces })}</span>
    </>
  )
}
