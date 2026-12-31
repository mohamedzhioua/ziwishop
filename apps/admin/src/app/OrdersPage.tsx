import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useBlocker, useNavigate } from '@tanstack/react-router'
import type { AdminOrderList } from '@ziwishop/api-client'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { isAnotherPage } from './isAnotherPage'
import { LeaveQuestion } from './LeaveQuestion'
import { List } from './List'
import { OrdersBar } from './OrdersBar'
import { ordersAct, ordersQuery, type AskedOrders, type OrdersToAct } from './ordersQuery'
import { OrdersTable } from './OrdersTable'

const tabs = ['all', 'to-confirm', 'to-send', 'cancelled'] as const

/**
 * The orders, a tab for each thing that staff do with them, and what can be done to several at once. The API says what that is and
 * which orders stand where. A count that is refused on a product leads here, to the orders that hold this variant.
 */
export function OrdersPage({ asked }: { asked: AskedOrders }) {
  const t = useTranslations('Orders')
  const menu = useTranslations('Menu')
  const list = useQuery(ordersQuery(asked))
  const act = useMutation(ordersAct)
  // True from the press on. `act` says so only at the next drawing, and a double click can be faster than that.
  const sending = useRef(false)
  // What is chosen belongs to one page of one tab: nobody acts on an order that they do not see.
  const here = JSON.stringify(asked)
  const [choice, setChoice] = useState<{ at: string; ids: string[] }>({ at: here, ids: [] })
  const { data } = list
  const chosen = data?.orders.filter(({ id }) => choice.at === here && choice.ids.includes(id)) ?? []
  // Whoever leaves now would not see which ones were refused. When the tab is closed, the browser asks in its own words.
  const leaving = useBlocker({ shouldBlockFn: isAnotherPage, disabled: !act.isPending, withResolver: true })
  const isAllDone = act.data?.refused.length === 0
  useEffect(() => {
    if (leaving.status !== 'blocked' || act.isPending) return
    if (isAllDone) leaving.proceed()
    else leaving.reset()
  }, [leaving, act.isPending, isAllDone])

  function choose(ids: string[]) {
    if (act.isPending) return
    setChoice({ at: here, ids })
    // Reasons stay for whoever works through them. That all went well is old news now.
    if (isAllDone) act.reset()
  }

  function send(what: OrdersToAct) {
    if (sending.current) return
    sending.current = true
    act.mutate(what, {
      onSuccess: ({ refused }) => setChoice({ at: here, ids: refused.map(({ id }) => id) }),
      onSettled: () => {
        sending.current = false
      },
    })
  }

  /** Why no order stands there. A tab without any is often good news, and another thing than a page after the last one. */
  function whyEmpty({ orders, counts, total, variant }: AdminOrderList) {
    if (orders.length > 0) return undefined
    if (asked.variant && !variant) return t('unknownSize')
    if (counts.all === 0) {
      if (asked.variant) return t('noneHolds')
      // The two signs keep the number apart from the sentence around it.
      if (asked.number !== undefined) return t('noneWithNumber', { number: `\u2066${asked.number}\u2069` })
    }
    // Of one size, or with one number, none stands here. Others may.
    const isNarrow = (asked.variant ?? asked.number) !== undefined
    return total === 0 && !isNarrow ? t(`none.${asked.tab ?? 'all'}`) : t('empty')
  }

  return (
    <>
      <h1 id="orders" className="text-xl font-semibold">
        {menu('orders')}
      </h1>
      <FindOrder number={asked.number} />
      {asked.variant && data?.variant && (
        <p className="mt-3 max-w-3xl wrap-anywhere">
          {t('holding')}{' '}
          <bdi className="font-medium">
            {data.variant.name} – {data.variant.colour} – {data.variant.size}
          </bdi>{' '}
          <span dir="ltr">({data.variant.code})</span>
        </p>
      )}
      {(asked.variant ?? asked.number) !== undefined && (
        <Link to="/orders" className="inline-flex min-h-11 items-center underline underline-offset-4">
          {t('showAll')}
        </Link>
      )}
      <Tabs asked={asked} counts={data?.counts} />
      <List list={list} to="/orders" empty={data && whyEmpty(data)}>
        {({ orders }) => (
          <OrdersTable orders={orders} chosen={chosen.map(({ id }) => id)} isBusy={act.isPending} onChoose={choose} />
        )}
      </List>
      <OrdersBar act={act} list={list} place={here} chosen={chosen} onAct={send} />
      {leaving.status === 'blocked' && act.isPending && (
        <LeaveQuestion question={t('leaving')} onStay={leaving.reset} onLeave={leaving.proceed} />
      )}
    </>
  )
}

/** Looks for the order with a number, on every tab. The API reads it however it is typed. */
function FindOrder({ number }: { number?: string }) {
  const t = useTranslations('Orders')
  const navigate = useNavigate()
  const field = useRef<HTMLInputElement>(null)

  // Not a new field for each number: the keyboard would lose its place.
  useEffect(() => {
    field.current!.value = number ?? ''
  }, [number])

  function find(event: SubmitEvent) {
    event.preventDefault()
    void navigate({ to: '/orders', search: { number: field.current!.value.trim() || undefined } })
  }

  return (
    <form role="search" onSubmit={find} autoComplete="off" className="mt-3 max-w-sm">
      <label htmlFor="order-number" className="text-sm">
        {t('number')}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          ref={field}
          id="order-number"
          dir="ltr"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          defaultValue={number}
          className="min-h-11 min-w-0 flex-1 rounded border border-line bg-panel px-3"
        />
        <button type="submit" className="min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel">
          {t('find')}
        </button>
      </div>
    </form>
  )
}

/** Links, so that a tab can be sent to a colleague and "back" works. */
function Tabs({ asked: { variant, number }, counts }: { asked: AskedOrders; counts?: AdminOrderList['counts'] }) {
  const t = useTranslations('Orders')
  const format = useFormatter()

  return (
    <nav aria-label={t('tabs')} className="mt-4 max-w-3xl border-b border-line">
      <ul className="flex flex-wrap gap-x-5">
        {tabs.map((tab) => (
          <li key={tab}>
            <Link
              to="/orders"
              search={{ tab: tab === 'all' ? undefined : tab, variant, number }}
              // Without this the first tab would count as the open one beside each other tab.
              activeOptions={{ explicitUndefined: true }}
              className="-mb-px flex min-h-11 items-center gap-x-1 border-b-2 border-transparent text-sm hover:border-line aria-[current=page]:border-ink aria-[current=page]:font-semibold"
            >
              {t(`tab.${tab}`)}{' '}
              {counts && <span className="text-ink-soft tabular-nums">({piecesText(format, counts[tab])})</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
