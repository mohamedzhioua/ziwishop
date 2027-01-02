import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act as inReact, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminOrder, OrdersActedOn, WhyNot } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { priceText } from '../lib/price'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

// The first page of a file reads its code first, and beside other work on the computer that can take longer than one second.
const SOON = { timeout: 10_000 }
configure({ asyncUtilTimeout: SOON.timeout })
vi.setConfig({ testTimeout: 30_000 })

// The page of one order. That one act does something to several, and how the question before a cancel works, stands in
// OrdersPage.test.tsx: both pages use the same parts.

const tnd = (amount: number) => ({ amount, currency: 'TND' }) as const

const fresh: AdminOrder = {
  id: 'id-one',
  number: '2345-6789',
  orderedAt: '2026-12-30T14:05:00.000Z',
  country: 'tn',
  tabs: ['to-confirm'],
  waits: 185,
  paymentState: 'waiting',
  deliveryState: 'not-sent',
  acts: ['confirm', 'cancel', 'money-received'],
  next: 'confirm',
  language: 'ar',
  confirmedAt: null,
  cancelledAt: null,
  cancelReason: null,
  lines: [
    { name: 'Merino crew-neck', colour: 'Navy', size: 'M', pieces: 2, price: tnd(199_000) },
    { name: 'Linen shirt', colour: 'White', size: 'L', pieces: 1, price: tnd(89_500) },
  ],
  costs: { pieces: tnd(487_500), delivery: tnd(7000), total: tnd(494_500) },
  returnRule: { days: 30, fee: tnd(5000) },
  address: {
    email: 'amal@example.com',
    name: 'أمل مثال',
    phone: '+216 00 000 000',
    addressLine1: '12 rue Exemple',
    addressLine2: 'Porte Exemple',
    postcode: '99999',
    town: 'Exempleville',
  },
  history: [
    { moment: '2026-12-30T14:06:00.000Z', event: 'mail-sent' },
    { moment: '2026-12-30T14:05:00.000Z', event: 'ordered' },
  ],
}
const confirmed = {
  tabs: ['to-send'],
  waits: null,
  acts: ['cancel', 'money-received'],
  next: 'money-received',
  confirmedAt: '2026-12-30T17:10:00.000Z',
} satisfies Partial<AdminOrder>
const cancelled = {
  tabs: ['cancelled'],
  waits: null,
  acts: [],
  next: null,
  cancelledAt: '2026-12-30T17:20:00.000Z',
  cancelReason: 'no-piece',
  history: [{ moment: '2026-12-30T17:20:00.000Z', event: 'cancelled' }, ...fresh.history],
} satisfies Partial<AdminOrder>

/** What the API holds now. */
let order: AdminOrder
/** What it says when it is asked for the order. Nothing: the order. */
const says = vi.fn<() => Promise<Response> | undefined>()
const act = vi.fn<(name: string, body: unknown) => Promise<Response>>()
const asked = vi.fn<(path: string) => void>()

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const problem = (status: number, rest: object = {}) =>
  answer({ type: 'about:blank', title: '', status, detail: '', ...rest }, status)
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
const done = () => answer({ done: [order.id], refused: [] } satisfies OrdersActedOn)
const refused = (why: WhyNot) => answer({ done: [], refused: [{ id: order.id, why }] } satisfies OrdersActedOn)
const become = (rest: Partial<AdminOrder>) => {
  order = { ...order, ...rest }
}

beforeEach(() => {
  order = fresh
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (request.method === 'POST') return act(pathname.split('/').at(-1)!, await request.json())
    if (!pathname.startsWith('/api/admin/ziwi/orders/')) return answer({ status: 'ok', version: '1.2.3' })
    // They have their own test, OrderNotes.test.tsx.
    if (pathname.endsWith('/notes')) return answer({ notes: [] })
    asked(pathname)
    return says() ?? answer(order)
  })
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom knows the element and neither of its functions.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement, answer = '') {
      this.open = false
      this.returnValue = answer
      this.dispatchEvent(new Event('close'))
    },
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  for (const mock of [says, act, asked]) mock.mockReset()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** A new load begins with this event, and so does a tab that is closed. When a page objects to it, the browser asks. */
const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

describe.each(Object.keys(languages) as Language[])('the page of an order in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const format = createFormatter({ locale: language })
  /** The library reads every space of the page as a plain one, also those before the French signs. */
  const plain = (text: string) => text.replaceAll(/\s+/g, ' ').trim()
  const price = (amount: number) => plain(priceText(format, tnd(amount)))
  const moment = (at: string) =>
    plain(format.dateTime(new Date(at), { dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'latn' }))

  function open(id = fresh.id, history = createMemoryHistory({ initialEntries: [`/ziwi/orders/${id}`] })) {
    rememberLanguage(language)
    const router = createAppRouter(history)
    render(<RouterProvider router={router} />)
    return router
  }
  const isThere = () => screen.findByRole('heading', { level: 1, name: new RegExp(fresh.number) })
  const part = (name: string) => screen.getByRole('region', { name: plain(name) })
  const text = (name: string) => plain(part(name).textContent)
  const stand = () => part(t('Order.stand'))
  const buttons = () =>
    within(stand())
      .queryAllByRole('button')
      .map((button) => plain(button.textContent))
  const actName = (name: AdminOrder['acts'][number]) => plain(t(`Orders.act.${name}`, { count: 1 }))
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name: plain(name) }))
  const says_ = (words: string) => screen.findByText(plain(words))
  const isGone = (words: string) => expect(screen.queryByText(plain(words))).toBeNull()

  /** Presses at once, which does nothing, and again when the button can be pressed. */
  async function countsNoPressAtOnce(name: AdminOrder['acts'][number]) {
    act.mockImplementation(() => new Promise(() => {}))
    const sent = act.mock.calls.length
    press(actName(name))
    // What was sent is said one turn later. This waits in the same line behind it, so it is no matter of how fast the computer is.
    await inReact(() => new Promise((resolve) => setTimeout(resolve)))
    isGone(t('Orders.working'))

    const button = screen.getByRole('button', { name: actName(name) })
    await vi.waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'), SOON)
    press(actName(name))
    await says_(t('Orders.working'))
    expect(act).toHaveBeenCalledTimes(sent + 1)
    expect(act).toHaveBeenLastCalledWith(name, { orders: [fresh.id] })
  }

  test('shows who bought what, where it goes, every cost and what holds for a return', async () => {
    open()
    const title = await isThere()
    // Closed off with two unseen signs: in Arabic a number of digits alone would turn around.
    expect(title.textContent).toBe(t('Order.numbered', { number: `\u2066${fresh.number}\u2069` }))
    expect(asked).toHaveBeenLastCalledWith('/api/admin/ziwi/orders/id-one')
    expect(plain(screen.getByRole('main').textContent)).toContain(moment(fresh.orderedAt))
    const back = within(screen.getByRole('main')).getByRole('link', { name: t('Menu.orders') })
    expect(back.getAttribute('href')).toBe('/ziwi/orders')

    const customer = within(part(t('Orders.customer')))
    // Each of them is closed off, or it would turn around what stands beside it.
    for (const typed of Object.values(fresh.address!)) {
      expect([typed, customer.getByText(typed!).closest('bdi')?.textContent]).toEqual([typed, typed])
    }
    expect(customer.getByText(t('Country.tn'))).toBeDefined()
    expect(customer.getByText(languages.ar.name).lang).toBe('ar')
    expect(customer.getByRole('link', { name: '+216 00 000 000' }).getAttribute('href')).toBe('tel:+21600000000')

    const rows = within(part(t('Order.bought')))
      .getAllByRole('row')
      .slice(1)
      .map((row) => [...row.children].map((cell) => plain(cell.textContent)))
    expect(rows).toEqual([
      ['Merino crew-neck Navy – M', '2', price(199_000)],
      ['Linen shirt White – L', '1', price(89_500)],
    ])
    const costs = [...part(t('Order.bought')).querySelectorAll('dt')].map((name) => [
      plain(name.textContent),
      plain(name.nextElementSibling!.textContent),
    ])
    expect(costs).toEqual([
      [t('Order.pieces'), price(487_500)],
      [t('Order.delivery'), price(7000)],
      [t('Orders.total'), price(494_500)],
    ])

    expect(text(t('Order.return'))).toContain(plain(t('Order.returnDays', { days: 30 })))
    expect(text(t('Order.return'))).toContain(plain(t('Order.returnFee', { fee: priceText(format, tnd(5000)) })))
  })

  test('says of a return that it is free, and in the right form for how many days', async () => {
    const forms: Record<Language, [number, string][]> = {
      en: [
        [1, 'The customer has 1 day from the day the parcel arrives to return a piece.'],
        [14, 'The customer has 14 days from the day the parcel arrives to return a piece.'],
      ],
      fr: [
        [1, 'Le client a 1 jour après la réception du colis pour retourner un article.'],
        [14, 'Le client a 14 jours après la réception du colis pour retourner un article.'],
      ],
      ar: [
        [1, 'يمكن للعميل إرجاع القطع خلال يوم واحد من يوم استلام الطرد.'],
        [2, 'يمكن للعميل إرجاع القطع خلال يومين من يوم استلام الطرد.'],
        [10, 'يمكن للعميل إرجاع القطع خلال 10 أيام من يوم استلام الطرد.'],
        [14, 'يمكن للعميل إرجاع القطع خلال 14 يومًا من يوم استلام الطرد.'],
        [100, 'يمكن للعميل إرجاع القطع خلال 100 يوم من يوم استلام الطرد.'],
      ],
    }
    for (const [days, words] of forms[language]) {
      become({ returnRule: { days, fee: tnd(0) } })
      open()
      await says_(words)
      await says_(t('Order.returnFree'))
      cleanup()
    }
  })

  test('says how payment and delivery stand, each for itself, and how long the order waits', async () => {
    open()
    await isThere()
    const states = () =>
      [...stand().querySelectorAll('dt')].map((name) => [
        plain(name.textContent),
        plain(name.nextElementSibling!.textContent),
      ])
    const waits = plain(t('Orders.waits.hours', { count: 3 }))
    expect(states()).toEqual([
      [t('Order.order'), `${t('Orders.is.to-confirm')} ${waits}`],
      [t('Order.payment'), t('Orders.payment.waiting')],
      [t('Order.delivery'), t('Order.deliveryState.not-sent')],
    ])

    // Paid before anybody has called: it waits for both.
    cleanup()
    become({ tabs: ['to-confirm', 'to-send'], paymentState: 'paid', acts: ['confirm', 'money-taken-back'] })
    open()
    await isThere()
    expect(states().slice(0, 2)).toEqual([
      [t('Order.order'), `${t('Orders.is.to-confirm')} ${waits} ${t('Orders.is.to-send')}`],
      [t('Order.payment'), t('Orders.payment.paid')],
    ])

    // It stands on no tab of its own. Then nothing is said, and no empty line is left.
    cleanup()
    become({ tabs: [], waits: null })
    open()
    await isThere()
    expect(states().map(([name]) => name)).toEqual([t('Order.payment'), t('Order.delivery')])
  })

  test('puts what comes next first and says it in words, and offers nothing that the API does not', async () => {
    open()
    await isThere()
    expect(buttons()).toEqual([actName('confirm'), actName('money-received'), actName('cancel')])
    await says_(t('Order.next.confirm'))
    const isStrong = () => [...stand().querySelectorAll('button')].map(({ className }) => className.includes('bg-ink'))
    expect(isStrong()).toEqual([true, false, false])

    // The API says it: what comes next is not always the first in the row.
    cleanup()
    become({ next: 'money-received' })
    open()
    await isThere()
    expect(buttons()).toEqual([actName('money-received'), actName('confirm'), actName('cancel')])
    await says_(t('Order.next.money-received'))

    cleanup()
    become({ next: null, acts: ['money-taken-back'] })
    open()
    await isThere()
    expect(buttons()).toEqual([actName('money-taken-back')])
    expect(isStrong()).toEqual([false])

    cleanup()
    become(cancelled)
    open()
    await isThere()
    expect(buttons()).toEqual([])
    expect(text(t('Order.stand'))).toContain(t('Orders.is.cancelled'))
  })

  test('confirms at one press, says so, and then offers the next thing', async () => {
    open()
    await isThere()
    act.mockImplementation(() => {
      become(confirmed)
      return done()
    })
    const before = asked.mock.calls.length
    // Two presses are one: the second comes before the page is drawn again.
    press(actName('confirm'))
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))
    expect(act.mock.calls).toEqual([['confirm', { orders: [fresh.id] }]])
    expect(asked.mock.calls.length).toBe(before + 1)
    expect(buttons()).toEqual([actName('money-received'), actName('cancel')])
    // The button is gone. Whoever works with the keyboard goes on from what was said.
    expect(plain(document.activeElement!.textContent)).toContain(plain(t('Orders.done.confirm', { count: 1 })))
  })

  test('a slow double tap does not do the next thing, whose button stands in the same place by then', async () => {
    open()
    await isThere()
    act.mockImplementationOnce(() => {
      become(confirmed)
      return done()
    })
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))
    expect(buttons()[0]).toBe(actName('money-received'))
    await countsNoPressAtOnce('money-received')
  })

  test.each([
    ['what comes next', confirmed, 'money-received', ['money-received', 'cancel']],
    // It still waits for its call. The second button is another one all the same.
    [
      'what else can be done',
      { acts: ['confirm', 'money-taken-back'], paymentState: 'paid' },
      'money-taken-back',
      ['confirm', 'money-taken-back'],
    ],
  ] satisfies [string, Partial<AdminOrder>, AdminOrder['acts'][number], AdminOrder['acts']][])(
    'a press that was meant for the button before does not count when a reading changes %s',
    async (_, rest, name, now) => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      open()
      await isThere()
      become(rest)
      vi.advanceTimersByTime(60_000)
      await vi.waitFor(() => expect(buttons()).toEqual(now.map(actName)), SOON)
      await countsNoPressAtOnce(name)
    },
  )

  test('says why nothing was done when somebody else was faster, and shows how the order is now', async () => {
    open()
    await isThere()
    act.mockImplementation(() => {
      become(cancelled)
      return refused('is-cancelled')
    })
    press(actName('confirm'))
    await says_(t('Orders.why.is-cancelled'))
    await says_(t('Orders.done.confirm', { count: 0 }))
    expect(buttons()).toEqual([])
    expect(text(t('Order.history'))).toContain(t('Orders.reasons.no-piece'))
  })

  test('asks before it cancels, and sends the reason', async () => {
    open()
    await isThere()
    press(actName('cancel'))
    const question = within(await screen.findByRole('alertdialog', { name: t('Orders.question', { count: 1 }) }))
    expect(act).not.toHaveBeenCalled()
    fireEvent.click(question.getByRole('radio', { name: t('Orders.reasons.no-piece') }))
    act.mockImplementation(() => {
      become(cancelled)
      return done()
    })
    fireEvent.click(question.getByRole('button', { name: actName('cancel') }))
    await says_(t('Orders.done.cancel', { count: 1 }))
    expect(act.mock.calls).toEqual([['cancel', { orders: [fresh.id], reason: 'no-piece' }]])
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  test.each([
    ['no answer came', noAnswer],
    ['the API failed', () => problem(500)],
  ])('is not certain whether it was done when %s, and shows how the order is now', async (_, fails) => {
    open()
    await isThere()
    act.mockImplementation(() => {
      become(confirmed)
      return fails()
    })
    press(actName('confirm'))
    await says_(t('Order.notCertain'))
    // It is one order: nothing is said of "the chosen ones", or of a list.
    isGone(t('Orders.notCertain'))
    expect(buttons()).toEqual([actName('money-received'), actName('cancel')])
    isGone(t('Order.notReadAgain'))
  })

  test('says when it could not be read again after that, and asks for it once more', async () => {
    open()
    await isThere()
    act.mockImplementation(noAnswer)
    says.mockImplementation(() => problem(500))
    press(actName('confirm'))
    await says_(t('Order.notCertain'))
    await says_(t('Order.notReadAgain'))
    // What was there before stays on the screen.
    expect(text(t('Order.stand'))).toContain(t('Orders.is.to-confirm'))

    says.mockReset()
    become(confirmed)
    press(t('List.tryAgain'))
    await vi.waitFor(() => expect(text(t('Order.stand'))).toContain(t('Orders.is.to-send')), SOON)
    isGone(t('Order.notReadAgain'))
  })

  test('tells everything that happened, the newest first, with its time and the reason of a cancel', async () => {
    const history: AdminOrder['history'] = [
      { moment: '2026-12-31T09:00:00.000Z', event: 'cancelled' },
      { moment: '2026-12-31T08:00:00.000Z', event: 'not-paid' },
      { moment: '2026-12-31T07:00:00.000Z', event: 'paid' },
      { moment: '2026-12-30T17:10:00.000Z', event: 'confirmed' },
      { moment: '2026-12-30T14:09:00.000Z', event: 'mail-given-up' },
      { moment: '2026-12-30T14:06:00.000Z', event: 'mail-sent' },
      { moment: '2026-12-30T14:05:00.000Z', event: 'ordered' },
    ]
    become({ ...cancelled, history })
    open()
    await isThere()
    const lines = within(part(t('Order.history'))).getAllByRole('listitem')
    expect(lines.map((line) => plain(line.textContent))).toEqual(
      history.map(({ event, moment: at }) =>
        [t(`Order.event.${event}`), moment(at), ...(event === 'cancelled' ? [t('Orders.reasons.no-piece')] : [])].join(
          ' ',
        ),
      ),
    )
  })

  test('says so when an order has no address, no rule or no phone number', async () => {
    become({ address: null, returnRule: null })
    open()
    await isThere()
    expect(text(t('Orders.customer'))).toContain(plain(t('Order.noAddress')))
    expect(part(t('Orders.customer')).querySelector('bdi')).toBeNull()
    // What is known stays: the parcel went to this country.
    expect(text(t('Orders.customer'))).toContain(t('Country.tn'))
    expect(text(t('Order.return'))).toBe(`${t('Order.return')} ${plain(t('Order.noRule'))}`)

    cleanup()
    become({ address: { ...fresh.address!, phone: null, addressLine2: null, postcode: null } })
    open()
    await isThere()
    expect(text(t('Orders.customer'))).toContain(t('Order.noPhone'))
    // The other link of this part leads to all orders of the customer.
    const links = within(part(t('Orders.customer'))).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/ziwi/customers/id-one'])

    // Two numbers in one: a phone would call neither.
    cleanup()
    become({ address: { ...fresh.address!, phone: '00 000 000 / 00 000 001' } })
    open()
    await isThere()
    expect(
      within(part(t('Orders.customer')))
        .getByText('00 000 000 / 00 000 001')
        .closest('a'),
    ).toBeNull()
  })

  test('says when there is no such order, and when it could not be loaded', async () => {
    says.mockImplementation(() => problem(404))
    open('id-none')
    expect(await screen.findByRole('heading', { level: 1, name: t('Page.notFound') })).toBeDefined()

    cleanup()
    says.mockImplementation(() =>
      problem(400, { type: '/problems/wrong-value', fields: [{ field: 'id', code: 'not-valid' }] }),
    )
    open('none')
    expect(await screen.findByRole('heading', { level: 1, name: t('Page.notFound') })).toBeDefined()

    cleanup()
    says.mockImplementation(noAnswer)
    open()
    await says_(t('Page.failed'))
    says.mockReset()
    press(t('List.tryAgain'))
    await isThere()
    isGone(t('Page.failed'))
  })

  test('is read again each minute, and a question stays open meanwhile', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    open()
    await isThere()
    press(actName('cancel'))
    const dialog = within(await screen.findByRole('alertdialog'))
    fireEvent.click(dialog.getByRole('radio', { name: t('Orders.reasons.other') }))
    become({ waits: 240 })
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(text(t('Order.stand'))).toContain(plain(t('Orders.waits.hours', { count: 4 }))), SOON)
    expect(dialog.getByRole<HTMLInputElement>('radio', { name: t('Orders.reasons.other') }).checked).toBe(true)
  })

  test('says so when it could not be read again after a minute, also when nobody did anything', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    open()
    await isThere()
    isGone(t('Order.notReadAgain'))

    says.mockImplementation(() => problem(500))
    vi.advanceTimersByTime(60_000)
    await says_(t('Order.notReadAgain'))
    // What was there before stays on the screen.
    expect(text(t('Order.stand'))).toContain(t('Orders.is.to-confirm'))

    // It is read again by itself. Nobody held the button, so the keyboard stays where it is.
    says.mockReset()
    become({ waits: 240 })
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(text(t('Order.stand'))).toContain(plain(t('Orders.waits.hours', { count: 4 }))), SOON)
    isGone(t('Order.notReadAgain'))
    expect(document.activeElement).toBe(document.body)

    says.mockImplementation(() => problem(500))
    vi.advanceTimersByTime(60_000)
    const again = await screen.findByRole('button', { name: t('List.tryAgain') })
    says.mockReset()
    become({ waits: 300 })
    again.focus()
    fireEvent.click(again)
    await vi.waitFor(() => expect(text(t('Order.stand'))).toContain(plain(t('Orders.waits.hours', { count: 5 }))), SOON)
    isGone(t('Order.notReadAgain'))
    // The button is gone. The keyboard goes on from where it stood.
    expect(document.activeElement!.matches('[role="status"]')).toBe(true)
  })

  test('forgets why nothing was done once the order stands differently, and not before', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const paid = {
      ...confirmed,
      paymentState: 'paid',
      acts: ['money-taken-back'],
      next: null,
    } satisfies Partial<AdminOrder>
    become(confirmed)
    open()
    await isThere()
    // Somebody else was faster, and then the page could not be read again.
    act.mockImplementation(() => {
      become(paid)
      return refused('is-paid')
    })
    says.mockImplementation(() => problem(500))
    press(actName('money-received'))
    await says_(t('Orders.why.is-paid'))
    await says_(t('Order.notReadAgain'))
    expect(text(t('Order.stand'))).toContain(t('Orders.payment.waiting'))

    // The first reading after it shows what the reason means.
    says.mockReset()
    press(t('List.tryAgain'))
    await vi.waitFor(() => expect(text(t('Order.stand'))).toContain(t('Orders.payment.paid')), SOON)
    await says_(t('Orders.why.is-paid'))
    // Nothing of its state is new.
    become({ history: [{ moment: '2026-12-31T09:00:00.000Z', event: 'mail-sent' }, ...fresh.history] })
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(within(part(t('Order.history'))).getAllByRole('listitem')).toHaveLength(3), SOON)
    await says_(t('Orders.why.is-paid'))

    become(confirmed)
    become({ paymentState: 'waiting' })
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(text(t('Order.stand'))).toContain(t('Orders.payment.waiting')), SOON)
    await vi.waitFor(() => isGone(t('Orders.why.is-paid')), SOON)
    isGone(t('Orders.done.money-received', { count: 0 }))
  })

  test('a number without its country is called in the country of the order, and in no other', async () => {
    const phone = '07700 900123'
    become({ country: 'gb', address: { ...fresh.address!, phone } })
    open()
    await isThere()
    expect(screen.getByRole('link', { name: phone }).getAttribute('href')).toBe('tel:+447700900123')

    cleanup()
    become({ country: 'tn' })
    open()
    await isThere()
    expect(screen.getByText(phone).closest('a')).toBeNull()
  })

  test('tells nobody to call where no number is kept', async () => {
    for (const address of [{ ...fresh.address!, phone: null }, null]) {
      become({ address })
      open()
      await isThere()
      await says_(t('Order.nextNoPhone'))
      isGone(t('Order.next.confirm'))
      expect(buttons()[0]).toBe(actName('confirm'))
      cleanup()
    }
  })

  test('asks whoever leaves while something is being done, and goes on by itself once it is', async () => {
    open()
    await isThere()
    let answers: (answer: Response) => void
    act.mockImplementation(() => new Promise((resolve) => (answers = resolve)))
    press(actName('confirm'))
    await says_(t('Orders.working'))
    fireEvent.click(screen.getByRole('link', { name: t('Menu.reports') }))
    await screen.findByRole('alertdialog', { name: t('Order.leaving') })
    answers!(await done())
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })).toBeDefined()
  })

  test('lets the browser ask at a new load while something is being done', async () => {
    window.history.replaceState(null, '', `/ziwi/orders/${fresh.id}`)
    const router = open(fresh.id, createBrowserHistory())
    try {
      await isThere()
      let answers: (answer: Response) => void
      act.mockImplementation(() => new Promise((resolve) => (answers = resolve)))
      expect(browserAsks()).toBe(false)
      press(actName('confirm'))
      await says_(t('Orders.working'))
      expect(browserAsks()).toBe(true)
      answers!(await done())
      await says_(t('Orders.done.confirm', { count: 1 }))
      expect(browserAsks()).toBe(false)
    } finally {
      router.history.destroy()
    }
  })

  test('after an act, the list no longer shows the order as it was before', async () => {
    const router = open()
    await isThere()
    const { queryClient } = router.options.context
    queryClient.setQueryData(['orders', {}], 'as it was')
    act.mockImplementation(done)
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))
    expect(queryClient.getQueryData(['orders', {}])).toBeUndefined()
  })

  test('says nothing of the order before when the address changes to another one', async () => {
    const router = open()
    await isThere()
    act.mockImplementation(done)
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))
    become({ id: 'id-two', number: 'H44H-RQHR' })
    void router.navigate({ to: '/orders/$id', params: { id: 'id-two' } })
    await screen.findByRole('heading', { level: 1, name: /H44H-RQHR/ })
    isGone(t('Orders.done.confirm', { count: 1 }))
  })
})
