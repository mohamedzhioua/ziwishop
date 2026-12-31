import type { ListedOrder } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { priceText } from '../lib/price'

interface Props {
  orders: ListedOrder[]
  /** The ids of those that are chosen. */
  chosen: string[]
  /** Whether something is being done to them. */
  isBusy: boolean
  onChoose: (ids: string[]) => void
}

/** As wide as a phone, the cells of an order stand under each other, as in the order list of Shopify. It is one table all the same. */
const wide = '@2xl:table-row'
const cell = '@2xl:px-3 @2xl:py-2'
/** What a cell says stands side by side on a phone, and on a wide screen each on a line of its own. */
const parts = 'flex flex-wrap gap-x-3 @2xl:table-cell *:@2xl:block'
const head = '@2xl:p-3 text-start font-medium'

/** The orders of one page, each with a box to choose it. */
export function OrdersTable({ orders, chosen, isBusy, onChoose }: Props) {
  const t = useTranslations('Orders')
  // What the API lets nobody do anything with is passed over.
  const open = orders.filter(({ acts }) => acts.length > 0).map(({ id }) => id)
  const isEach = open.length > 0 && open.every((id) => chosen.includes(id))

  return (
    <div className="@container rounded border border-line bg-panel">
      <table aria-labelledby="orders" aria-busy={isBusy} className="block w-full aria-busy:opacity-60 @2xl:table">
        <thead className="block text-ink-soft @2xl:table-header-group">
          <tr className={`flex items-center gap-x-3 pe-3 ${wide}`}>
            <td className="@2xl:w-11">
              <label className={box}>
                <input
                  type="checkbox"
                  aria-label={t('chooseAll')}
                  checked={isEach}
                  disabled={open.length === 0}
                  ref={(input) => {
                    if (input) input.indeterminate = !isEach && chosen.length > 0
                  }}
                  onChange={() => onChoose(isEach ? [] : open)}
                  className={tick}
                />
              </label>
            </td>
            <th scope="col" className={head}>
              {t('order')}
            </th>
            <th scope="col" className={head}>
              {t('customer')}
            </th>
            <th scope="col" className={head}>
              {t('state')}
            </th>
            <th scope="col" className={`${head} ms-auto @2xl:text-end`}>
              {t('total')}
            </th>
          </tr>
        </thead>
        <tbody className="block @2xl:table-row-group @2xl:align-top">
          {orders.map((order) => (
            <OrderRow
              key={order.id}
              order={order}
              isChosen={chosen.includes(order.id)}
              onChoose={(isChosen) =>
                onChoose(isChosen ? [...chosen, order.id] : chosen.filter((id) => id !== order.id))
              }
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

const box = 'flex size-11 items-center justify-center'
const tick = 'size-5 shrink-0 accent-ink'

interface RowProps {
  order: ListedOrder
  isChosen: boolean
  onChoose: (isChosen: boolean) => void
}

function OrderRow({ order, isChosen, onChoose }: RowProps) {
  const t = useTranslations()
  const format = useFormatter()
  const { id, number, name, country, tabs, waits, paymentState, acts, total, pieces, piecesOfVariant } = order
  const moment = new Date(order.orderedAt)

  return (
    <tr className={`grid grid-cols-[auto_1fr_auto] border-t border-line pe-3 pb-2 ${wide}`}>
      <td className="row-span-3">
        <label className={box}>
          <input
            type="checkbox"
            aria-labelledby={`order-${id}`}
            checked={isChosen}
            // One that was refused stays chosen. It can be let go, also when nothing can be done with it any more.
            disabled={acts.length === 0 && !isChosen}
            onChange={() => onChoose(!isChosen)}
            className={tick}
          />
        </label>
      </td>
      <th scope="row" className={`${cell} ${parts} pt-3 text-start font-normal`}>
        <span id={`order-${id}`} dir="ltr" className="font-medium whitespace-nowrap">
          {number}
        </span>{' '}
        <span className="text-ink-soft *:whitespace-nowrap">
          <span>{format.dateTime(moment, { dateStyle: 'medium', numberingSystem: 'latn' })}</span>{' '}
          <span>{format.dateTime(moment, { timeStyle: 'short', numberingSystem: 'latn' })}</span>
        </span>
      </th>
      <td className={`${cell} ${parts} wrap-anywhere`}>
        {/* The span is the line. `bdi` as a line would stand at the side where its own language begins. */}
        <span className={name === null ? 'text-ink-soft' : ''}>
          {name === null ? t('Orders.noName') : <bdi>{name}</bdi>}
        </span>{' '}
        <span className="text-ink-soft">{t(`Country.${country}`)}</span>
      </td>
      <td className={`${cell} ${parts} col-span-2 col-start-2 row-start-3`}>
        {tabs.includes('to-confirm') && <span className="text-waiting">{t('Orders.is.to-confirm')}</span>}{' '}
        {waits !== null && (
          <span className="whitespace-nowrap text-waiting">
            <Waits minutes={waits} />
          </span>
        )}{' '}
        {tabs.includes('to-send') && <span>{t('Orders.is.to-send')}</span>}{' '}
        {tabs.includes('cancelled') && <span>{t('Orders.is.cancelled')}</span>}{' '}
        <span className={paymentState === 'paid' ? 'text-ok' : 'text-ink-soft'}>
          {t(`Orders.payment.${paymentState}`)}
        </span>
      </td>
      <td className={`${cell} col-start-3 row-span-2 row-start-1 ps-3 pt-3 text-end tabular-nums`}>
        <span className="whitespace-nowrap">{priceText(format, total)}</span>{' '}
        <span className="block text-ink-soft">{t('Orders.pieces', { count: pieces })}</span>
        {piecesOfVariant !== null && (
          <span className="block font-medium whitespace-nowrap">
            {' '}
            {t('Orders.ofThisSize', { count: piecesText(format, piecesOfVariant) })}
          </span>
        )}
      </td>
    </tr>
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
