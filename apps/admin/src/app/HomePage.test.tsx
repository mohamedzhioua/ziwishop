import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { HomeNumbers, HomeTasks, PeriodNumbers } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { priceText } from '../lib/price'
import './HomePage'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

const SOON = { timeout: 10_000 }
configure({ asyncUtilTimeout: SOON.timeout })
vi.setConfig({ testTimeout: 30_000 })

const nothing: HomeTasks = { toConfirm: 0, lowStock: 0, withoutRule: [], mailGivenUp: 0 }
const tnd = (amount: number) => ({ amount, currency: 'TND' }) as const
const now: PeriodNumbers = {
  ...{ from: '2026-12-02', to: '2026-12-31', orders: 12, pieces: 9 },
  ...{ sales: tnd(1_200_000), average: tnd(100_000) },
}
const before: PeriodNumbers = {
  ...{ from: '2026-11-02', to: '2026-12-01', orders: 8, pieces: 12 },
  ...{ sales: tnd(1_198_000), average: tnd(100_000) },
}
const none = { orders: 0, pieces: 0, sales: tnd(0), average: null }

let tasks: HomeTasks
let numbers: Omit<HomeNumbers, 'country'>
/** Another answer than these two, or none. */
const other = vi.fn<(path: string) => Promise<Response> | undefined>()
const asked: string[] = []

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))

beforeEach(() => {
  tasks = nothing
  numbers = { timeZone: 'Africa/Tunis', now, before }
  vi.stubGlobal('fetch', (request: Request) => {
    const { pathname, search, searchParams } = new URL(request.url)
    asked.push(pathname + search)
    const others = other(pathname)
    if (others) return others
    if (pathname === '/api/admin/ziwi/home/tasks') return answer(tasks)
    if (pathname === '/api/admin/ziwi/home/numbers') return answer({ ...numbers, country: searchParams.get('country') })
    return answer({ status: 'ok', version: '1.2.3' })
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  other.mockReset()
  asked.length = 0
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('Home in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const format = createFormatter({ locale: language })
  /** The library reads every space of the page as a plain one, also those before the French signs. */
  const plain = (text: string) => text.replaceAll(/\s+/g, ' ').trim()
  const price = (amount: number) => priceText(format, tnd(amount))

  function open(address = '/') {
    rememberLanguage(language)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    return router
  }
  const part = async (name: string) => within(await screen.findByRole('region', { name }))
  const toDo = () => part(t('Home.tasks'))
  const sold = () => part(t('Home.numbers'))
  /** What stands under each name. */
  async function four() {
    const terms = await (await sold()).findAllByRole('term')
    return terms.map((term) => plain(term.parentElement!.textContent))
  }

  test('lists only what waits, each with its number and the way to its page', async () => {
    tasks = { toConfirm: 3, lowStock: 1, withoutRule: ['fr', 'gb'], mailGivenUp: 2 }
    open()
    const links = await (await toDo()).findAllByRole('link')
    expect(links.map((link) => [plain(link.textContent), link.getAttribute('href')])).toEqual([
      [plain(t('Home.toConfirm', { count: 3 })), '/ziwi/orders?tab=to-confirm'],
      [plain(t('Home.mailGivenUp', { count: 2 })), '/ziwi/orders?mail=given-up'],
      [plain(t('Home.lowStock', { count: 1 })), '/ziwi/products/low-stock'],
      [plain(t('Home.withoutRule', { count: 2 })), '/ziwi/settings'],
    ])
    expect((await toDo()).getByText(`${t('Country.fr')} – ${t('Country.gb')}`)).toBeDefined()
    expect((await toDo()).queryByText(t('Home.nothing'))).toBeNull()
    cleanup()

    tasks = { ...nothing, lowStock: 5 }
    open()
    expect(await (await toDo()).findAllByRole('link')).toHaveLength(1)
  })

  test('says calmly that there is nothing to do', async () => {
    open()
    expect(await (await toDo()).findByText(t('Home.nothing'))).toBeDefined()
    expect((await toDo()).queryByRole('listitem')).toBeNull()
  })

  test('says each of the four numbers, the one before, and the difference in words and without a colour', async () => {
    open()
    const was = (value: string) => t('Home.before', { value })
    expect(await four()).toEqual(
      [
        `${t('Home.orders')} 12 ${was('8')} ${t('Home.higher', { percent: percent(0.5) })}`,
        `${t('Home.sales')} ${price(1_200_000)} ${was(price(1_198_000))} ${t('Home.almostUnchanged')}`,
        `${t('Home.average')} ${price(100_000)} ${was(price(100_000))} ${t('Home.unchanged')}`,
        `${t('Home.pieces')} 9 ${was('12')} ${t('Home.lower', { percent: percent(0.25) })}`,
      ].map(plain),
    )
    const region = await screen.findByRole('region', { name: t('Home.numbers') })
    expect(region.querySelector('[class*=text-ok], [class*=text-problem], [class*=text-waiting]')).toBeNull()
    // The days are those of the shop, wherever somebody reads this.
    for (const day of ['2026-12-02', '2026-12-31', '2026-11-02', '2026-12-01']) {
      const said = new Intl.DateTimeFormat(language, { day: 'numeric', timeZone: 'UTC', numberingSystem: 'latn' })
      expect(region.textContent).toContain(said.format(new Date(day)).replaceAll(/\D/g, ''))
    }
  })
  const percent = (part: number) =>
    format.number(part, { style: 'percent', maximumFractionDigits: 0, numberingSystem: 'latn' })

  test('has no percentage beside nothing, and no average without an order', async () => {
    numbers.before = { ...before, ...none }
    open()
    const noneBefore = plain(t('Home.noneBefore'))
    for (const said of await four()) {
      expect(said).toContain(noneBefore)
      expect(said).not.toMatch(/[%٪]/)
    }
    cleanup()

    numbers = { ...numbers, now: { ...now, ...none }, before }
    open()
    const [orders, , average] = await four()
    expect(orders).toContain(plain(t('Home.lower', { percent: percent(1) })))
    expect(average).toBe(
      plain(`${t('Home.average')} ${t('Home.noOrder')} ${t('Home.before', { value: price(100_000) })}`),
    )
  })

  test('shows another country at a press, and has it in the address', async () => {
    const router = open()
    await four()
    expect(asked).toContain('/api/admin/ziwi/home/numbers?country=tn')
    const choice = () => within(screen.getByRole('navigation', { name: t('Home.country') }))
    expect(choice().getByRole('link', { current: 'page' }).textContent).toBe(t('Country.tn'))

    fireEvent.click(choice().getByRole('link', { name: t('Country.gb') }))
    await vi.waitFor(() => expect(asked.at(-1)).toBe('/api/admin/ziwi/home/numbers?country=gb'), SOON)
    expect(router.state.location.href).toBe('/?country=gb')
    expect(choice().getByRole('link', { current: 'page' }).textContent).toBe(t('Country.gb'))
  })

  test('says when a country is refused, and the way to another one stays', async () => {
    const fields = [{ field: 'country', code: 'unknown' }]
    other.mockImplementation((path) =>
      path.endsWith('/numbers')
        ? answer({ type: '/problems/wrong-value', title: '', status: 400, detail: '', fields }, 400)
        : undefined,
    )
    open('/?country=de')
    expect(await (await sold()).findByText(t('Home.unknownCountry'))).toBeDefined()
    expect((await sold()).queryByRole('button')).toBeNull()
    expect((await sold()).getAllByRole('link')).toHaveLength(3)
  })

  test('each part loads by itself, says when it could not, and tries again', async () => {
    other.mockImplementation((path) => (path.endsWith('/tasks') ? new Promise(() => {}) : undefined))
    open()
    await four()
    expect((await toDo()).getByText(t('List.loading'))).toBeDefined()
    cleanup()

    other.mockImplementation((path) =>
      path.endsWith('/tasks') ? Promise.reject(new TypeError('Failed to fetch')) : undefined,
    )
    open()
    expect(await (await toDo()).findByText(t('Home.failed'))).toBeDefined()
    expect((await toDo()).queryByText(t('Home.nothing'))).toBeNull()
    await four()
    expect(await screen.findByText(t('ApiStatus.running', { version: '1.2.3' }))).toBeDefined()

    other.mockReset()
    fireEvent.click((await toDo()).getByRole('button', { name: t('List.tryAgain') }))
    expect(await (await toDo()).findByText(t('Home.nothing'))).toBeDefined()
  })

  test('says that what stands there is old when it cannot be loaded again', async () => {
    tasks = { ...nothing, toConfirm: 1 }
    const router = open()
    await (await toDo()).findByRole('link')
    other.mockImplementation((path) => (path.endsWith('/tasks') ? answer({}, 500) : undefined))
    void router.options.context.queryClient.invalidateQueries({ queryKey: ['home', 'tasks'] })
    expect(await (await toDo()).findByText(t('Home.notReadAgain'))).toBeDefined()
    expect((await toDo()).getByRole('link')).toBeDefined()
  })

  test('forgets what it showed when somebody leaves', async () => {
    tasks = { ...nothing, toConfirm: 1 }
    const router = open()
    await (await toDo()).findByRole('link')
    await router.navigate({ to: '/reports' })
    await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })
    const { queryClient } = router.options.context
    await vi.waitFor(() => expect(queryClient.getQueryData(['home', 'tasks'])).toBeUndefined(), SOON)
  })
})
