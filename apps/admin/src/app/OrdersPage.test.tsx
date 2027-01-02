import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act as inReact, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminOrderList, ListedOrder, OrdersActedOn, ProblemDetails } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { priceText } from '../lib/price'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

// The first page of a file reads its code first, and beside other work on the computer that can take longer than one second.
const SOON = { timeout: 10_000 }
configure({ asyncUtilTimeout: SOON.timeout })
vi.setConfig({ testTimeout: 30_000 })

// The list of orders. That a list waits, fails and is asked again stands in ProductsPage.test.tsx: both use List.tsx.

const order = (number: string, rest: Partial<ListedOrder> = {}): ListedOrder => ({
  id: `id-${number}`,
  number,
  orderedAt: '2026-12-30T14:05:00.000Z',
  country: 'tn',
  tabs: ['to-confirm'],
  waits: 185,
  paymentState: 'waiting',
  deliveryState: 'not-sent',
  acts: ['confirm', 'cancel', 'money-received'],
  name: 'Amal Exemple',
  pieces: 3,
  piecesOfVariant: null,
  total: { amount: 199_000, currency: 'TND' },
  ...rest,
})
const [first, second, third] = [order('K7MP-3XQ9'), order('2345-6789'), order('H44H-RQHR')]
const cancelled = { tabs: ['cancelled'], waits: null, acts: [] } satisfies Partial<ListedOrder>

/** What the API holds now. */
let orders: ListedOrder[]
/** What it says instead of a list, or beside its rows. */
const says = vi.fn<(asked: URLSearchParams) => Partial<AdminOrderList> | ProblemDetails | undefined>()
const act = vi.fn<(name: string, body: unknown) => Promise<Response>>()
const asked = vi.fn<(query: string) => void>()

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
const actedOn = (done: string[], refused: OrdersActedOn['refused'] = []) =>
  answer({ done, refused } satisfies OrdersActedOn)
/** The API changes these rows from now on. */
const become = (rest: Partial<ListedOrder>, ...changed: ListedOrder[]) => {
  orders = orders.map((one) => (changed.some(({ id }) => id === one.id) ? { ...one, ...rest } : one))
}

beforeEach(() => {
  orders = [first, second, third]
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname, searchParams, search } = new URL(request.url)
    if (request.method === 'POST') return act(pathname.split('/').at(-1)!, await request.json())
    if (pathname !== '/api/admin/ziwi/orders') return answer({ status: 'ok', version: '1.2.3' })
    asked(search)
    const tab = (searchParams.get('tab') ?? 'all') as ListedOrder['tabs'][number]
    const said = says(searchParams)
    if (said && 'status' in said) return answer(said, said.status)
    const on = (name: typeof tab) => orders.filter(({ tabs }) => name === 'all' || tabs.includes(name))
    const counts = {
      all: orders.length,
      'to-confirm': on('to-confirm').length,
      'to-send': on('to-send').length,
      cancelled: on('cancelled').length,
    }
    const list = { page: 1, size: 24, total: counts[tab], counts, variant: null, orders: on(tab) }
    return answer({ ...list, ...said } satisfies AdminOrderList)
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

/** How long an order waits, in the words of each language: one line for each plural form. */
const WAITS: Record<Language, [minutes: number, text: string][]> = {
  en: [
    [0, 'Waiting for less than a minute'],
    [1, 'Waiting for 1 minute'],
    [59, 'Waiting for 59 minutes'],
    [60, 'Waiting for 1 hour'],
    [185, 'Waiting for 3 hours'],
    [1439, 'Waiting for 23 hours'],
    [1440, 'Waiting for 1 day'],
    [4320, 'Waiting for 3 days'],
  ],
  fr: [
    [0, 'En attente depuis moins d’une minute'],
    [1, 'En attente depuis 1 minute'],
    [59, 'En attente depuis 59 minutes'],
    [60, 'En attente depuis 1 heure'],
    [185, 'En attente depuis 3 heures'],
    [1439, 'En attente depuis 23 heures'],
    [1440, 'En attente depuis 1 jour'],
    [4320, 'En attente depuis 3 jours'],
  ],
  ar: [
    [0, 'ينتظر منذ أقل من دقيقة'],
    [1, 'ينتظر منذ دقيقة'],
    [2, 'ينتظر منذ دقيقتين'],
    [3, 'ينتظر منذ 3 دقائق'],
    [59, 'ينتظر منذ 59 دقيقة'],
    [60, 'ينتظر منذ ساعة'],
    [120, 'ينتظر منذ ساعتين'],
    [185, 'ينتظر منذ 3 ساعات'],
    [1439, 'ينتظر منذ 23 ساعة'],
    [1440, 'ينتظر منذ يوم'],
    [2880, 'ينتظر منذ يومين'],
    [4320, 'ينتظر منذ 3 أيام'],
    [15_840, 'ينتظر منذ 11 يومًا'],
    [144_000, 'ينتظر منذ 100 يوم'],
  ],
}

describe.each(Object.keys(languages) as Language[])('the list of orders in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const format = createFormatter({ locale: language })
  /** The library reads every space of the page as a plain one, also those before the French signs. */
  const plain = (text: string) => text.replaceAll(/\s+/g, ' ')

  function open(address = '/orders') {
    rememberLanguage(language)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    return router
  }
  const table = () => screen.findByRole('table', { name: t('Menu.orders') })
  const tabs = () => within(screen.getByRole('navigation', { name: t('Orders.tabs') })).getAllByRole('link')
  const row = (number: string) => screen.getByRole('rowheader', { name: new RegExp(number) }).closest('tr')!
  const boxes = () => within(screen.getByRole('table')).getAllByRole<HTMLInputElement>('checkbox')
  const box = (number: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: number })
  const chosen = () =>
    boxes()
      .filter(({ checked }) => checked)
      .map((one) => one.getAttribute('aria-labelledby') ?? one.ariaLabel)
  const all = () => screen.getByRole<HTMLInputElement>('checkbox', { name: t('Orders.chooseAll') })
  const actName = (name: ListedOrder['acts'][number], count = 1) => t(`Orders.act.${name}`, { count })
  const acts = () => {
    const words = (['confirm', 'money-received', 'money-taken-back', 'cancel'] as const).filter((name) =>
      [1, 2, 3].some((count) => screen.queryByRole('button', { name: actName(name, count) })),
    )
    return words
  }
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name: plain(name) }))
  const says_ = (text: string) => screen.findByText(plain(text))
  const text = () => plain(screen.getByRole('main').textContent)

  test('opens from the menu with every order, and each tab says how many it has and keeps to its own', async () => {
    become({ tabs: ['to-send'], waits: null, acts: ['money-received', 'cancel'] }, second)
    become(cancelled, third)
    open('/')
    fireEvent.click(await screen.findByRole('link', { name: t('Menu.orders') }))

    await table()
    expect(screen.getByRole('heading', { level: 1, name: t('Menu.orders') })).toBeDefined()
    const words = () => tabs().map((tab) => plain(tab.textContent))
    expect(words()).toEqual([
      `${t('Orders.tab.all')} (3)`,
      `${t('Orders.tab.to-confirm')} (1)`,
      `${t('Orders.tab.to-send')} (1)`,
      `${t('Orders.tab.cancelled')} (1)`,
    ])
    const here = () => tabs().map((tab) => tab.getAttribute('aria-current') === 'page')
    expect(here()).toEqual([true, false, false, false])

    for (const [at, number, name] of [
      [1, first.number, 'to-confirm'],
      [2, second.number, 'to-send'],
      [3, third.number, 'cancelled'],
    ] as const) {
      fireEvent.click(tabs()[at]!)
      await vi.waitFor(() => expect(screen.getAllByRole('rowheader')).toHaveLength(1), SOON)
      await vi.waitFor(() => expect(row(number)).toBeDefined(), SOON)
      expect(here()).toEqual([0, 1, 2, 3].map((place) => place === at))
      expect(asked).toHaveBeenLastCalledWith(`?tab=${name}`)
    }
  })

  test('says of each order who bought it, when, what it costs and where it stands', async () => {
    orders = [
      first,
      // A name in the other direction than the page, and one that nobody kept.
      order('2345-6789', {
        name: 'أمل مثال',
        country: 'gb',
        tabs: ['to-confirm', 'to-send'],
        waits: 60,
        paymentState: 'paid',
        acts: ['confirm', 'money-taken-back'],
        pieces: 1,
        total: { amount: 5990, currency: 'GBP' },
      }),
      order('H44H-RQHR', { ...cancelled, name: null, country: 'fr', total: { amount: 5990, currency: 'EUR' } }),
    ]
    open()
    await table()
    const cells = (number: string) => [...row(number).children].slice(1).map((cell) => plain(cell.textContent).trim())
    const moment = new Date(first.orderedAt)
    const day = format.dateTime(moment, { dateStyle: 'medium', numberingSystem: 'latn' })
    const time = format.dateTime(moment, { timeStyle: 'short', numberingSystem: 'latn' })
    const said = (...parts: string[]) => plain(parts.join(' ')).trim()
    const waits = (count: number) => t('Orders.waits.hours', { count })
    const price = (amount: number, currency: 'TND' | 'EUR' | 'GBP') => priceText(format, { amount, currency })

    expect(cells(first.number)).toEqual([
      said(first.number, day, time),
      said('Amal Exemple', t('Country.tn')),
      said(t('Orders.is.to-confirm'), waits(3), t('Orders.payment.waiting')),
      said(price(199_000, 'TND'), t('Orders.pieces', { count: 3 })),
    ])
    expect(cells('2345-6789').slice(1)).toEqual([
      said('أمل مثال', t('Country.gb')),
      said(t('Orders.is.to-confirm'), waits(1), t('Orders.is.to-send'), t('Orders.payment.paid')),
      said(price(5990, 'GBP'), t('Orders.pieces', { count: 1 })),
    ])
    expect(cells('H44H-RQHR').slice(1)).toEqual([
      said(t('Orders.noName'), t('Country.fr')),
      said(t('Orders.is.cancelled'), t('Orders.payment.waiting')),
      said(price(5990, 'EUR'), t('Orders.pieces', { count: 3 })),
    ])
    // Closed off, or it would turn around what stands beside it.
    expect(screen.getByText('أمل مثال').tagName).toBe('BDI')
    expect(screen.getByText(first.number).dir).toBe('ltr')
  })

  test('says in plain words how long an order waits', async () => {
    orders = WAITS[language].map(([waits], at) => order(`N${10 + at}`, { waits }))
    open('/orders?tab=to-confirm')
    await table()
    expect(
      WAITS[language].map(([waits, words], at) => [waits, plain(row(`N${10 + at}`).textContent).includes(words)]),
    ).toEqual(WAITS[language].map(([waits]) => [waits, true]))
  })

  test('offers what the API says can be done with one of those chosen, and nothing before one is', async () => {
    become({ acts: ['money-taken-back'] }, second)
    become({ acts: [] }, third)
    open()
    await table()
    expect(acts()).toEqual([])

    fireEvent.click(box(second.number))
    expect(acts()).toEqual(['money-taken-back'])
    await says_(t('Orders.chosen', { count: 1 }))
    fireEvent.click(box(first.number))
    expect(acts()).toEqual(['confirm', 'money-received', 'money-taken-back', 'cancel'])

    // Nothing can be done with the third one, so it cannot be chosen, and "all" passes over it.
    expect(box(third.number).disabled).toBe(true)
    fireEvent.click(all())
    expect(chosen()).toEqual([])
    expect(acts()).toEqual([])
    fireEvent.click(box(first.number))
    expect([all().checked, all().indeterminate]).toEqual([false, true])
    fireEvent.click(all())
    expect(chosen()).toHaveLength(3)
    await says_(t('Orders.chosen', { count: 2 }))
    expect([all().checked, all().indeterminate]).toEqual([true, false])
  })

  test.each([
    ['confirm', 'confirm'],
    ['money-received', 'money-received'],
    ['money-taken-back', 'money-taken-back'],
  ] as const)('does "%s" to all those chosen, says how many, and reads the list again', async (name, route) => {
    become({ acts: [name] }, first, second)
    open()
    await table()
    fireEvent.click(box(first.number))
    fireEvent.click(box(second.number))
    act.mockImplementation(() => {
      become({ tabs: ['to-send'], waits: null, acts: ['cancel'] }, first, second)
      return actedOn([first.id, second.id])
    })
    const before = asked.mock.calls.length
    press(actName(name, 2))
    // Two presses are one: the second comes before the page is drawn again.
    press(actName(name, 2))

    await says_(t(`Orders.done.${name}`, { count: 2 }))
    expect(act.mock.calls).toEqual([[route, { orders: [first.id, second.id] }]])
    expect(asked.mock.calls.length).toBe(before + 1)
    expect(row(first.number).textContent).toContain(t('Orders.is.to-send'))
    expect(chosen()).toEqual([])
    // The button is gone. Whoever works with the keyboard goes on from what was said.
    expect(document.activeElement?.textContent).toContain(plain(t(`Orders.done.${name}`, { count: 2 })))
  })

  test('names each order that was refused, says why, and keeps it chosen, so that it can be sent again', async () => {
    open('/orders?tab=to-confirm')
    await table()
    fireEvent.click(all())
    act.mockImplementation(() => {
      // Somebody else confirmed the second one meanwhile: it leaves this tab.
      become({ tabs: ['to-send'], waits: null, acts: ['cancel'] }, first, second)
      return actedOn(
        [first.id],
        [
          { id: second.id, why: 'is-confirmed' },
          { id: third.id, why: 'being-saved' },
        ],
      )
    })
    press(actName('confirm', 3))

    await says_(t('Orders.done.confirm', { count: 1 }))
    const reasons = screen.getByRole('list', { name: t('Orders.notDone') }).querySelectorAll('li')
    expect([...reasons].map((one) => plain(one.textContent))).toEqual([
      plain(`${second.number} ${t('Orders.why.is-confirmed')}`),
      plain(`${third.number} ${t('Orders.why.being-saved')}`),
    ])
    expect(screen.queryByRole('rowheader', { name: new RegExp(second.number) })).toBeNull()
    expect(box(third.number).checked).toBe(true)
    await says_(t('Orders.chosen', { count: 1 }))

    act.mockImplementation(() => {
      become({ tabs: ['to-send'], waits: null }, third)
      return actedOn([third.id])
    })
    press(actName('confirm'))
    await vi.waitFor(() => expect(act).toHaveBeenLastCalledWith('confirm', { orders: [third.id] }), SOON)
    await says_(t('Orders.none.to-confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))
    expect(screen.queryByRole('list', { name: t('Orders.notDone') })).toBeNull()
  })

  /** Presses at once, which does nothing, and again when the button can be pressed. */
  async function countsNoPressAtOnce(name: ListedOrder['acts'][number]) {
    act.mockImplementation(() => new Promise(() => {}))
    const sent = act.mock.calls.length
    press(actName(name))
    // What was sent is said one turn later. This waits in the same line behind it, so it is no matter of how fast the computer is.
    await inReact(() => new Promise((resolve) => setTimeout(resolve)))
    expect(screen.queryByText(plain(t('Orders.working')))).toBeNull()

    const button = screen.getByRole('button', { name: actName(name) })
    await vi.waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'), SOON)
    press(actName(name))
    await says_(t('Orders.working'))
    expect(act).toHaveBeenCalledTimes(sent + 1)
  }
  const toSend = { tabs: ['to-send'], waits: null, acts: ['money-received', 'cancel'] } satisfies Partial<ListedOrder>
  const isConfirmed = () => {
    become(toSend, first)
    return actedOn([], [{ id: first.id, why: 'is-confirmed' }])
  }

  test('a slow double tap does not do the next thing to an order that was refused and stays chosen', async () => {
    open()
    await table()
    fireEvent.click(box(first.number))
    act.mockImplementationOnce(isConfirmed)
    press(actName('confirm'))
    await says_(t('Orders.why.is-confirmed'))
    await vi.waitFor(() => expect(acts()).toEqual(['money-received', 'cancel']), SOON)
    await countsNoPressAtOnce('money-received')
  })

  test('a press that was meant for the button before does not count when a reading changes what can be done', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    open()
    await table()
    fireEvent.click(box(first.number))
    become(toSend, first)
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(acts()).toEqual(['money-received', 'cancel']), SOON)
    await countsNoPressAtOnce('money-received')
  })

  test('whoever chooses other orders changes the buttons on purpose, and can press at once', async () => {
    become({ acts: ['money-taken-back'] }, second)
    open()
    await table()
    const canPress = (name: ListedOrder['acts'][number], count: number) =>
      screen.getByRole('button', { name: actName(name, count) }).getAttribute('aria-disabled') === 'false'
    fireEvent.click(box(first.number))
    expect(canPress('confirm', 1)).toBe(true)
    fireEvent.click(box(second.number))
    expect(canPress('money-taken-back', 2)).toBe(true)
    fireEvent.click(box(second.number))

    // Also while the buttons rest: whoever has been to a box since then means what stands there now.
    act.mockImplementationOnce(isConfirmed)
    press(actName('confirm'))
    await says_(t('Orders.why.is-confirmed'))
    await vi.waitFor(() => expect(acts()).toEqual(['money-received', 'cancel']), SOON)
    fireEvent.click(box(third.number))
    expect(canPress('confirm', 2)).toBe(true)
  })

  test('says of a refused one that is on the page for how it is now, also when nothing can be done with it any more', async () => {
    open()
    await table()
    fireEvent.click(box(first.number))
    act.mockImplementation(() => {
      become(cancelled, first)
      return actedOn([], [{ id: first.id, why: 'is-cancelled' }])
    })
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 0 }))
    await says_(t('Orders.why.is-cancelled'))
    expect(box(first.number).checked).toBe(true)
    expect(acts()).toEqual([])
    // It can be let go.
    fireEvent.click(box(first.number))
    expect(box(first.number).checked).toBe(false)
  })

  test.each([
    ['no answer came', noAnswer],
    ['the API failed', () => answer({ type: 'about:blank', title: '', status: 500, detail: '' }, 500)],
  ])('is not certain what was changed when %s, and reads the list again', async (_, fails) => {
    open()
    await table()
    fireEvent.click(box(first.number))
    fireEvent.click(box(second.number))
    act.mockImplementation(() => {
      become({ tabs: ['to-send'], waits: null, acts: ['cancel'] }, first)
      return fails()
    })
    press(actName('confirm', 2))
    await says_(t('Orders.notCertain'))
    expect(row(first.number).textContent).toContain(t('Orders.is.to-send'))
    expect(row(second.number).textContent).toContain(t('Orders.is.to-confirm'))
    expect(chosen()).toHaveLength(2)
    expect(screen.queryByText(plain(t('Orders.notReadAgain')))).toBeNull()

    // It names those that it means, also when others are chosen by then.
    const meant = () =>
      [...screen.getByRole('list', { name: t('Orders.notCertain') }).children].map((one) => one.textContent)
    expect(meant()).toEqual([first.number, second.number])
    fireEvent.click(box(first.number))
    fireEvent.click(box(third.number))
    expect(meant()).toEqual([first.number, second.number])
  })

  test('says when the list could not be read again after that, and asks for it once more', async () => {
    open()
    await table()
    fireEvent.click(box(first.number))
    act.mockImplementation(noAnswer)
    says.mockReturnValue({ type: 'about:blank', title: '', status: 500, detail: '' })
    press(actName('confirm'))
    await says_(t('Orders.notCertain'))
    await says_(t('Orders.notReadAgain'))
    // What was there before stays on the screen.
    expect(row(first.number).textContent).toContain(t('Orders.is.to-confirm'))

    says.mockReturnValue(undefined)
    become({ tabs: ['to-send'], waits: null }, first)
    press(t('List.tryAgain'))
    await vi.waitFor(() => expect(row(first.number).textContent).toContain(t('Orders.is.to-send')), SOON)
    expect(screen.queryByText(plain(t('Orders.notReadAgain')))).toBeNull()
  })

  test('asks before it cancels, and wants a reason', async () => {
    open()
    await table()
    fireEvent.click(box(first.number))
    fireEvent.click(box(second.number))
    const question = t('Orders.question', { count: 2 })
    press(actName('cancel', 2))
    let dialog = within(await screen.findByRole('alertdialog', { name: question }))
    fireEvent.click(dialog.getByRole('button', { name: plain(t('Orders.keep', { count: 2 })) }))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull(), SOON)
    expect(act).not.toHaveBeenCalled()
    expect(chosen()).toHaveLength(2)

    press(actName('cancel', 2))
    dialog = within(await screen.findByRole('alertdialog', { name: question }))
    const cancel = dialog.getByRole('button', { name: actName('cancel', 2) })
    fireEvent.click(cancel)
    expect(dialog.getByText(t('Orders.noReason'))).toBeDefined()
    expect(act).not.toHaveBeenCalled()

    expect(dialog.getAllByRole('radio')).toHaveLength(4)
    fireEvent.click(dialog.getByRole('radio', { name: t('Orders.reasons.not-confirmed') }))
    expect(dialog.queryByText(t('Orders.noReason'))).toBeNull()
    act.mockImplementation(() => {
      become(cancelled, first)
      return actedOn([first.id], [{ id: second.id, why: 'is-paid' }])
    })
    fireEvent.click(cancel)
    await says_(t('Orders.done.cancel', { count: 1 }))
    expect(act.mock.calls).toEqual([['cancel', { orders: [first.id, second.id], reason: 'not-confirmed' }]])
    expect(screen.queryByRole('alertdialog')).toBeNull()
    // "Already paid" would not say what to do now.
    await says_(t('Orders.paidFirst'))
  })

  test('takes the question back when somebody goes to another tab while it is open', async () => {
    const router = open('/orders?tab=to-send')
    await says_(t('Orders.none.to-send'))
    fireEvent.click(tabs()[1]!)
    await table()
    fireEvent.click(box(first.number))
    press(actName('cancel'))
    await screen.findByRole('alertdialog')
    inReact(() => router.history.back())
    await says_(t('Orders.none.to-send'))
    expect(screen.queryByRole('alertdialog')).toBeNull()

    inReact(() => router.history.forward())
    await table()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  test('is read again each minute. A question stays open, and what left the page is no longer chosen', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    open('/orders?tab=to-confirm')
    await table()
    fireEvent.click(box(first.number))
    fireEvent.click(box(second.number))
    press(actName('cancel', 2))
    const dialog = within(await screen.findByRole('alertdialog'))
    fireEvent.click(dialog.getByRole('radio', { name: t('Orders.reasons.other') }))

    become({ waits: 240 }, first)
    become({ tabs: ['to-send'], waits: null }, second)
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(
      () => expect(plain(row(first.number).textContent)).toContain(plain(t('Orders.waits.hours', { count: 4 }))),
      SOON,
    )
    expect(plain(tabs()[1]!.textContent)).toContain('(2)')
    expect(dialog.getByRole<HTMLInputElement>('radio', { name: t('Orders.reasons.other') }).checked).toBe(true)
    fireEvent.click(dialog.getByRole('button', { name: plain(t('Orders.keep', { count: 2 })) }))

    await says_(t('Orders.chosen', { count: 1 }))
    expect(chosen()).toEqual([`order-${first.id}`])
    act.mockImplementation(() => actedOn([first.id]))
    press(actName('confirm'))
    await vi.waitFor(() => expect(act).toHaveBeenLastCalledWith('confirm', { orders: [first.id] }), SOON)
  })

  test('says so when it could not be read again after a minute, also when nobody did anything', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    open()
    await table()
    expect(screen.queryByText(plain(t('Orders.notReadAgain')))).toBeNull()

    says.mockReturnValue({ type: 'about:blank', title: '', status: 500, detail: '' })
    vi.advanceTimersByTime(60_000)
    await says_(t('Orders.notReadAgain'))
    // What was there before stays on the screen.
    expect(plain(row(first.number).textContent)).toContain(plain(t('Orders.waits.hours', { count: 3 })))

    says.mockReturnValue(undefined)
    become({ waits: 240 }, first)
    screen.getByRole('button', { name: t('List.tryAgain') }).focus()
    press(t('List.tryAgain'))
    await vi.waitFor(
      () => expect(plain(row(first.number).textContent)).toContain(plain(t('Orders.waits.hours', { count: 4 }))),
      SOON,
    )
    expect(screen.queryByText(plain(t('Orders.notReadAgain')))).toBeNull()
    expect(screen.queryByRole('button', { name: t('List.tryAgain') })).toBeNull()
    // The button is gone. The keyboard goes on from where it stood.
    expect(document.activeElement!.matches('[role="status"]')).toBe(true)
  })

  test('asks whoever leaves while something is being done, and goes on by itself when nothing was refused', async () => {
    const router = open()
    await table()
    let answers: (answer: Response) => void
    act.mockImplementation(() => new Promise((done) => (answers = done)))
    const refused = { done: [], refused: [{ id: first.id, why: 'being-saved' }] } satisfies OrdersActedOn
    const leave = () => fireEvent.click(screen.getByRole('link', { name: t('Menu.reports') }))
    const question = () => screen.findByRole('alertdialog', { name: t('Orders.leaving') })
    const isClosed = () => vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull(), SOON)
    const begin = async () => {
      press(actName('confirm'))
      await says_(t('Orders.working'))
      leave()
      await question()
    }
    fireEvent.click(box(first.number))

    await begin()
    fireEvent.click(screen.getByRole('button', { name: t('Form.stay') }))
    await isClosed()
    answers!(Response.json(refused))
    await says_(t('Orders.why.being-saved'))

    // Who was refused has to be seen, so the page stays.
    await begin()
    answers!(Response.json(refused))
    await isClosed()
    await says_(t('Orders.why.being-saved'))
    expect(router.state.location.pathname).toBe('/orders')

    await begin()
    answers!(Response.json({ done: [first.id], refused: [] } satisfies OrdersActedOn))
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })).toBeDefined()

    // Nothing is on its way any more, so nobody is asked.
    fireEvent.click(screen.getByRole('link', { name: t('Menu.orders') }))
    await table()
    leave()
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })).toBeDefined()
  })

  test('after an act, no other tab shows an order as it was before', async () => {
    open('/orders?tab=to-confirm')
    await table()
    fireEvent.click(tabs()[0]!)
    await vi.waitFor(() => expect(asked).toHaveBeenLastCalledWith(''), SOON)
    await says_(t('List.page', { page: 1, pages: 1 }))
    fireEvent.click(box(first.number))
    act.mockImplementation(() => {
      become({ tabs: ['to-send'], waits: null }, first)
      return actedOn([first.id])
    })
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))

    says.mockReturnValue({ type: 'about:blank', title: '', status: 500, detail: '' })
    fireEvent.click(tabs()[1]!)
    await says_(t('List.failed'))
    expect(screen.queryByText(first.number)).toBeNull()
  })

  test('after a cancel, the page of a product and the list of low stock forget how many pieces were promised', async () => {
    const router = open()
    await table()
    const { queryClient } = router.options.context
    const keys = [
      ['product', 'id-kaftan'],
      ['products', 'low-stock', 1],
    ]
    for (const key of keys) queryClient.setQueryData(key, 'as it was')
    const known = () => keys.map((key) => queryClient.getQueryData(key))
    act.mockImplementation(() => actedOn([first.id]))
    fireEvent.click(box(first.number))
    press(actName('confirm'))
    await says_(t('Orders.done.confirm', { count: 1 }))
    expect(known()).toEqual(['as it was', 'as it was'])

    fireEvent.click(box(first.number))
    press(actName('cancel'))
    const dialog = within(await screen.findByRole('alertdialog'))
    fireEvent.click(dialog.getByRole('radio', { name: t('Orders.reasons.other') }))
    fireEvent.click(dialog.getByRole('button', { name: actName('cancel') }))
    await says_(t('Orders.done.cancel', { count: 1 }))
    expect(known()).toEqual([undefined, undefined])
  })

  test('shows the orders that hold a size, with how many pieces of it, and the way back to all of them', async () => {
    const variant = { name: 'Merino crew-neck', colour: 'Navy', size: 'M', code: 'CREW-NAVY-M' }
    become({ piecesOfVariant: 2 }, first, second, third)
    says.mockImplementation((query) => (query.get('variant') ? { variant } : undefined))
    open('/orders?variant=id-variant')
    await table()
    expect(asked).toHaveBeenLastCalledWith('?variant=id-variant')
    for (const part of [t('Orders.holding'), 'Merino crew-neck – Navy – M', 'CREW-NAVY-M']) {
      expect(text()).toContain(plain(part))
    }
    expect(plain(row(first.number).textContent)).toContain(plain(t('Orders.ofThisSize', { count: 2 })))
    // The tabs keep to this size.
    fireEvent.click(tabs()[1]!)
    await vi.waitFor(() => expect(asked).toHaveBeenLastCalledWith('?tab=to-confirm&variant=id-variant'), SOON)

    become({ piecesOfVariant: null }, first, second, third)
    fireEvent.click(screen.getByRole('link', { name: t('Orders.showAll') }))
    await vi.waitFor(() => expect(text()).not.toContain('CREW-NAVY-M'), SOON)
    expect(asked).toHaveBeenLastCalledWith('')
  })

  test('says that a checkout has the pieces when no order holds them, and that a size does not exist', async () => {
    const variant = { name: 'Merino crew-neck', colour: 'Navy', size: 'M', code: 'CREW-NAVY-M' }
    orders = []
    says.mockReturnValue({ variant })
    open('/orders?variant=id-variant')
    await says_(t('Orders.noneHolds'))
    expect(text()).toContain('CREW-NAVY-M')

    // There is an order that holds it, on another tab.
    cleanup()
    says.mockReturnValue({
      variant,
      counts: { all: 1, 'to-confirm': 0, 'to-send': 1, cancelled: 0 },
    })
    open('/orders?tab=to-confirm&variant=id-variant')
    // Not that no order waits for a call: another one can, without this size.
    await says_(t('Orders.empty'))
    expect(screen.queryByText(plain(t('Orders.noneHolds')))).toBeNull()

    cleanup()
    says.mockReturnValue({ variant: null })
    open('/orders?variant=id-none')
    await says_(t('Orders.unknownSize'))
    expect(screen.queryByText(plain(t('Orders.noneHolds')))).toBeNull()
  })

  test('shows the orders whose customer got no e-mail, says how one leaves the list, and leads back to all', async () => {
    open('/orders?mail=given-up')
    await table()
    expect(asked).toHaveBeenLastCalledWith('?mail=given-up')
    expect(text()).toContain(plain(t('Orders.withoutEmail')))
    fireEvent.click(tabs()[1]!)
    await vi.waitFor(() => expect(asked).toHaveBeenLastCalledWith('?tab=to-confirm&mail=given-up'), SOON)

    orders = []
    fireEvent.click(tabs()[0]!)
    await says_(t('Orders.noneWithoutEmail'))
    // On this tab none stands, but on another one.
    says.mockReturnValue({ counts: { all: 1, 'to-confirm': 0, 'to-send': 1, cancelled: 0 } })
    fireEvent.click(tabs()[1]!)
    await says_(t('Orders.empty'))

    fireEvent.click(screen.getByRole('link', { name: t('Orders.showAll') }))
    await vi.waitFor(() => expect(asked).toHaveBeenLastCalledWith(''), SOON)
    expect(text()).not.toContain(plain(t('Orders.withoutEmail')))
  })

  test('finds an order by the number that a buyer says on the phone, whatever it looks like', async () => {
    const router = open('/orders?tab=cancelled')
    await says_(t('Orders.none.cancelled'))
    const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: t('Orders.number') })
    says.mockImplementation((query) => {
      if (!query.get('number')) return undefined
      const found = query.get('number') === '23456789' ? [second] : []
      const counts = { all: found.length, 'to-confirm': found.length, 'to-send': 0, cancelled: 0 }
      return { orders: found, total: found.length, counts }
    })
    fireEvent.change(field(), { target: { value: ' 23456789 ' } })
    press(t('Orders.find'))
    await vi.waitFor(() => expect(screen.getAllByRole('rowheader')).toHaveLength(1), SOON)
    expect(row(second.number)).toBeDefined()
    expect(asked).toHaveBeenLastCalledWith('?number=23456789')
    expect(field().value).toBe('23456789')

    // The same after the page was loaded again.
    cleanup()
    open(router.state.location.href)
    await table()
    expect(asked).toHaveBeenLastCalledWith('?number=23456789')
    expect(field().value).toBe('23456789')

    fireEvent.change(field(), { target: { value: 'none' } })
    press(t('Orders.find'))
    await vi.waitFor(
      () => expect(text()).toContain(plain(t('Orders.noneWithNumber', { number: '\u2066none\u2069' }))),
      SOON,
    )
    expect(field().value).toBe('none')

    fireEvent.change(field(), { target: { value: '' } })
    press(t('Orders.find'))
    await table()
    expect(asked).toHaveBeenLastCalledWith('')
  })

  test('says of an order that is found, but not on this tab, only that nothing is here', async () => {
    says.mockReturnValue({ counts: { all: 1, 'to-confirm': 1, 'to-send': 0, cancelled: 0 } })
    open('/orders?tab=cancelled&number=23456789')
    await says_(t('Orders.empty'))
  })

  test('leaves the keyboard where it is when it searches, and shows the number that the address has', async () => {
    const router = open()
    await table()
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: t('Orders.number') })
    const find = screen.getByRole('button', { name: t('Orders.find') })
    for (const [at, number] of [
      [find, 'first'],
      [field, 'second'],
    ] as const) {
      fireEvent.change(field, { target: { value: number } })
      at.focus()
      fireEvent.click(find)
      await vi.waitFor(() => expect(asked).toHaveBeenLastCalledWith(`?number=${number}`), SOON)
      expect(document.activeElement).toBe(at)
    }
    inReact(() => router.history.back())
    await vi.waitFor(() => expect(field.value).toBe('first'), SOON)
  })

  test('has a sentence for each empty tab, which is another one than for a page after the last', async () => {
    orders = []
    for (const [address, words] of [
      ['/orders', t('Orders.none.all')],
      ['/orders?tab=to-confirm', t('Orders.none.to-confirm')],
      ['/orders?tab=to-send', t('Orders.none.to-send')],
      ['/orders?tab=cancelled', t('Orders.none.cancelled')],
    ] as const) {
      open(address)
      await says_(words)
      expect(screen.queryByRole('table')).toBeNull()
      cleanup()
    }
    says.mockReturnValue({ page: 9, total: 30 })
    open('/orders?page=9')
    await says_(t('Orders.empty'))
  })

  test('leads from page to page within a tab, and forgets there what was chosen', async () => {
    says.mockImplementation((query) => ({ page: Number(query.get('page') ?? 1), total: 60 }))
    open('/orders?tab=to-confirm')
    await table()
    fireEvent.click(box(first.number))
    fireEvent.click(screen.getByRole('link', { name: t('List.next') }))
    await says_(t('List.page', { page: 2, pages: 3 }))
    expect(asked).toHaveBeenLastCalledWith('?tab=to-confirm&page=2')
    expect(chosen()).toEqual([])
    expect(tabs()[1]!.getAttribute('aria-current')).toBe('page')

    // The last orders of a later page were done: there are two pages less by now.
    cleanup()
    says.mockImplementation((query) =>
      query.get('page') === '3' ? { page: 3, total: 24, orders: [] } : { page: 1, total: 24 },
    )
    open('/orders?tab=to-confirm&page=3')
    await says_(t('Orders.empty'))
    fireEvent.click(screen.getByRole('link', { name: t('List.previous') }))
    await table()
    expect(asked).toHaveBeenLastCalledWith('?tab=to-confirm&page=1')

    cleanup()
    const fields = [{ field: 'variant', code: 'not-valid' as const }]
    says.mockReturnValue({ type: '/problems/wrong-value', title: '', status: 400, detail: '', fields })
    open('/orders?variant=none')
    await says_(t('List.failed'))
    expect(text()).toContain(`variant – ${t('FieldCode.not-valid')}`)
  })
})
