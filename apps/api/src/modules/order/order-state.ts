import type { FollowedState } from './followed-order.js'
import {
  ORDER_ACTS,
  type CancelReason,
  type OrderAct,
  type OrderTab,
  type PaymentState,
  type WhyNot,
} from './staff-answers.js'

/** All that the rules below look at. Nothing is sent before plan 05: from then on they look at the delivery too. */
export interface OrderState {
  needsCall: boolean
  paymentState: PaymentState
  confirmedAt: Date | null
  cancelledAt: Date | null
}

/**
 * Why an act cannot be done to an order as it is now. Null: it can. The one place that says so, for the act itself and for the page
 * that offers it (docs/architecture/bag-and-order.md, part 3). Every way to pay is cash until plan 04, so money can always be
 * taken back. A cancel says its `reason`: that nobody confirmed the order is not true any more once somebody has.
 */
export function whyNot(
  act: OrderAct,
  { needsCall, paymentState, confirmedAt, cancelledAt }: OrderState,
  reason?: CancelReason,
): WhyNot | null {
  if (act === 'money-taken-back') return paymentState === 'paid' ? null : 'is-not-paid'
  if (cancelledAt !== null) return 'is-cancelled'
  if (reason === 'not-confirmed' && confirmedAt !== null) return 'is-confirmed'
  if (act !== 'confirm') return paymentState === 'paid' ? 'is-paid' : null
  if (!needsCall) return 'needs-no-call'
  return confirmedAt === null ? null : 'is-confirmed'
}

/** The tabs on which an order stands, beside `all`. `TABS` in the repository asks the database for the same. */
export function tabsOf({ needsCall, paymentState, confirmedAt, cancelledAt }: OrderState): OrderTab[] {
  if (cancelledAt !== null) return ['cancelled']
  const tabs: OrderTab[] = []
  if (needsCall && confirmedAt === null) tabs.push('to-confirm')
  if (confirmedAt !== null || paymentState === 'paid') tabs.push('to-send')
  return tabs
}

/**
 * How an order stands, for its buyer: one word, the first of its tabs. Every order needs a call today. From plan 04 on one that is paid
 * online has none, and needs a word of its own while its money is not there.
 */
export function stateForBuyer({ needsCall, confirmedAt, cancelledAt }: OrderState): FollowedState {
  if (cancelledAt !== null) return 'cancelled'
  return needsCall && confirmedAt === null ? 'to-confirm' : 'to-send'
}

/** What staff can do with an order now. */
export const actsOf = (order: OrderState): OrderAct[] => ORDER_ACTS.filter((act) => whyNot(act, order) === null)

/** Which of these acts comes next. To cancel, or to take money back, is never what an order waits for. */
export const nextOf = (acts: OrderAct[]): OrderAct | null =>
  (['confirm', 'money-received'] as const).find((act) => acts.includes(act)) ?? null

/** For how many whole minutes an order has waited for its call at `moment`. Null: it is not to be confirmed. */
export const waitsOf = (order: OrderState & { orderedAt: Date }, moment: Date): number | null =>
  tabsOf(order).includes('to-confirm')
    ? Math.max(0, Math.floor((moment.getTime() - order.orderedAt.getTime()) / 60_000))
    : null
