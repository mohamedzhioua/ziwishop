import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { Customer, CustomerList, ListedCustomer, ListedOrder } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { priceText } from '../lib/price'
import './CustomerPage'
import './CustomersPage'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

const SOON = { timeout: 10_000 }
configure({ asyncUtilTimeout: SOON.timeout })
vi.setConfig({ testTimeout: 30_000 })

const tnd = (amount: number) => ({ amount, currency: 'TND' }) as const
const eur = (amount: number) => ({ amount, currency: 'EUR' }) as const

const amal: ListedCustomer = {
  ...{ id: 'id-amal', name: 'أمل مثال', email: 'amal@example.com', lastOrderedAt: '2026-12-30T14:05:00.000Z' },
  ...{ orders: 4, cancelled: 1 },
  bought: [
    { country: 'tn', orders: 2, total: tnd(494_500) },
    { country: 'fr', orders: 1, total: eur(5990) },
  ],
}
const sami: ListedCustomer = {
  ...{ id: 'id-sami', name: 'Sami Exemple', email: 'sami@example.com', lastOrderedAt: '2026-12-29T14:05:00.000Z' },
  ...{ orders: 1, cancelled: 1, bought: [] },
}
const past = (number: string, rest: Partial<ListedOrder> = {}): ListedOrder => ({
  ...{
    id: `id-${number}`,
    number,
    orderedAt: '2026-12-30T14:05:00.000Z',
    country: 'tn',
    tabs: ['to-send'],
    waits: null,
  },
  ...{ paymentState: 'waiting', deliveryState: 'not-sent', acts: [], name: 'أمل مثال', pieces: 2 },
  ...{ piecesOfVariant: null, total: tnd(494_500), ...rest },
})

const search = vi.fn<(body: { search: string | null; page?: number }) => Promise<Response> | undefined>()
const one = vi.fn<(address: string) => Promise<Response> | undefined>()
const addresses: string[] = []
let listed: CustomerList
let customer: Customer

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const problem = (status: number, rest: object = {}) =>
  answer({ type: 'about:blank', title: '', status, detail: '', ...rest }, status)

beforeEach(() => {
  listed = { page: 1, size: 24, total: 2, customers: [amal, sami] }
  const orders = [past('2345-6789'), past('K7MP-3XQ9', { country: 'fr', tabs: ['cancelled'], total: eur(5990) })]
  customer = { ...amal, phone: '00 000 000', pastOrders: { page: 1, size: 24, total: 2, orders } }
  vi.stubGlobal('fetch', async (request: Request) => {
    addresses.push(request.url)
    const { pathname, search: query } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/customers/search')
      return search((await request.json()) as never) ?? answer(listed)
    if (pathname.startsWith('/api/admin/ziwi/customers/')) return one(pathname + query) ?? answer(customer)
    return answer({ status: 'ok', version: '1.2.3' })
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  for (const mock of [search, one]) mock.mockReset()
  addresses.length = 0
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the customers in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const format = createFormatter({ locale: language })
  /** The library reads every space of the page as a plain one, also those before the French signs. */
  const plain = (text: string) => text.replaceAll(/\s+/g, ' ').trim()
  const price = (money: Parameters<typeof priceText>[1]) => plain(priceText(format, money))
  const day = (at: string) => plain(format.dateTime(new Date(at), { dateStyle: 'medium', numberingSystem: 'latn' }))

  function open(address = '/customers') {
    rememberLanguage(language)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    return router
  }
  const says = (words: string) => screen.findByText(plain(words))
  const field = () => screen.getByRole<HTMLInputElement>('searchbox', { name: t('Customers.search') })
  function find(typed: string) {
    fireEvent.change(field(), { target: { value: typed } })
    fireEvent.click(screen.getByRole('button', { name: t('Orders.find') }))
  }
  const rows = () =>
    within(screen.getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((row) => [...row.children].map((cell) => plain(cell.textContent)))
  const askedLast = () => search.mock.calls.at(-1)![0]

  test('lists each with their last order, how many they have, and a sum for each country', async () => {
    open()
    await screen.findByRole('link', { name: 'أمل مثال' })
    expect(rows()).toEqual([
      [
        'أمل مثال amal@example.com',
        day(amal.lastOrderedAt),
        plain(`${t('Customers.orders', { count: 4 })} ${t('Customers.cancelled', { count: 1 })}`),
        `${t('Country.tn')} ${price(tnd(494_500))} ${t('Country.fr')} ${price(eur(5990))}`,
      ],
      [
        'Sami Exemple sami@example.com',
        day(sami.lastOrderedAt),
        plain(`${t('Customers.orders', { count: 1 })} ${t('Customers.cancelled', { count: 1 })}`),
        t('Customers.nothing'),
      ],
    ])
    for (const typed of [amal.name, amal.email]) expect(screen.getByText(typed).tagName).toBe('BDI')
    expect(screen.getByRole('link', { name: 'أمل مثال' }).getAttribute('href')).toBe('/ziwi/customers/id-amal')
  })

  test('looks for what was typed, on the first page, and keeps it out of every address and out of the storage', async () => {
    listed = { ...listed, page: 2, total: 30 }
    const router = open('/customers?page=2')
    await screen.findByRole('link', { name: 'أمل مثال' })
    expect(askedLast()).toEqual({ search: null, page: 2 })

    listed = { page: 1, size: 24, total: 1, customers: [amal] }
    find('  amal@ ')
    await vi.waitFor(() => expect(rows()).toHaveLength(1), SOON)
    expect(askedLast()).toEqual({ search: 'amal@' })
    expect(router.state.location.href).toBe('/customers')

    // The way back from a customer finds the same list.
    fireEvent.click(screen.getByRole('link', { name: 'أمل مثال' }))
    await screen.findByRole('heading', { level: 1, name: 'أمل مثال' })
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.customers') }))
    await screen.findByRole('searchbox')
    expect(field().value).toBe('amal@')
    expect(askedLast()).toEqual({ search: 'amal@' })
    const kept = JSON.stringify([addresses, router.history.location, { ...localStorage }, { ...sessionStorage }])
    expect(kept).not.toContain('amal@')
    expect(field().closest('form')!.getAttribute('autocomplete')).toBe('off')

    fireEvent.click(screen.getByRole('button', { name: t('Customers.showAll') }))
    await vi.waitFor(() => expect(askedLast()).toEqual({ search: null }), SOON)
    expect(field().value).toBe('')
    expect(document.activeElement).toBe(field())
    expect(screen.queryByRole('button', { name: t('Customers.showAll') })).toBeNull()
  })

  test('says that there are none yet, that none was found, and that this page has none', async () => {
    listed = { page: 1, size: 24, total: 0, customers: [] }
    open()
    await says(t('Customers.none'))
    find('nobody')
    await says(t('Customers.noneFound'))
    cleanup()

    listed = { page: 9, size: 24, total: 2, customers: [] }
    open('/customers?page=9')
    await says(t('Customers.empty'))
    expect(screen.getByRole('link', { name: t('List.previous') }).getAttribute('href')).toBe('/ziwi/customers?page=1')
  })

  test('says that the list could not be loaded, and what the API refuses', async () => {
    search.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')))
    open()
    await says(t('List.failed'))
    search.mockReset()
    fireEvent.click(screen.getByRole('button', { name: t('List.tryAgain') }))
    await screen.findByRole('link', { name: 'أمل مثال' })

    search.mockImplementation(() =>
      problem(400, { type: '/problems/wrong-value', fields: [{ field: '/search', code: 'too-long' }] }),
    )
    find('x'.repeat(101))
    expect((await screen.findByText('/search')).parentElement!.textContent).toContain(t('FieldCode.too-long'))
  })

  test('shows one: how to reach them, what they bought in each country, and every order', async () => {
    open('/customers/id-amal')
    const title = await screen.findByRole('heading', { level: 1, name: 'أمل مثال' })
    expect(title.firstElementChild!.tagName).toBe('BDI')
    const contact = within(screen.getByRole('region', { name: t('Order.contact') }))
    expect(contact.getByText('amal@example.com').tagName).toBe('BDI')
    // Without its code it is a number of the country of their newest order.
    expect(contact.getByRole('link').getAttribute('href')).toBe('tel:+21600000000')

    const bought = within(screen.getByRole('region', { name: t('Customers.bought') }))
    expect(bought.getAllByRole('listitem').map(({ textContent }) => plain(textContent))).toEqual([
      plain(`${t('Country.tn')} ${t('Customers.orders', { count: 2 })} ${price(tnd(494_500))}`),
      plain(`${t('Country.fr')} ${t('Customers.orders', { count: 1 })} ${price(eur(5990))}`),
    ])
    expect(bought.getByText(new RegExp(plain(t('Customers.cancelledBeside', { count: 1 }))))).toBeDefined()

    expect(rows().map(([order, country, state, total]) => [order!.slice(0, 9), country, state, total])).toEqual([
      ...[
        ['2345-6789', t('Country.tn'), `${t('Orders.is.to-send')} ${t('Orders.payment.waiting')}`],
        ['K7MP-3XQ9', t('Country.fr'), `${t('Orders.is.cancelled')} ${t('Orders.payment.waiting')}`],
      ].map((row, at) => [
        ...row,
        plain(`${price([tnd(494_500), eur(5990)][at]!)} ${t('Orders.pieces', { count: 2 })}`),
      ]),
    ])
    expect(screen.getByRole('link', { name: 'K7MP-3XQ9' }).getAttribute('href')).toBe('/ziwi/orders/id-K7MP-3XQ9')
  })

  test('says when somebody only has cancelled orders and gave no number', async () => {
    const orders = [past('2345-6789', { tabs: ['cancelled'] })]
    customer = { ...sami, phone: null, pastOrders: { page: 1, size: 24, total: 1, orders } }
    open('/customers/id-sami')
    await says(t('Customers.allCancelled'))
    await says(t('Order.noPhone'))
  })

  test('has more pages of orders, and keeps who it is when one of them does not come', async () => {
    customer.pastOrders.total = 30
    one.mockImplementation((address) => (address.includes('page=2') ? problem(500) : undefined))
    open('/customers/id-amal')
    const next = await screen.findByRole('link', { name: t('List.next') })
    expect(next.getAttribute('href')).toBe('/ziwi/customers/id-amal?page=2')
    fireEvent.click(next)
    await says(t('List.failed'))
    expect(screen.getByText('amal@example.com')).toBeDefined()
    one.mockReset()
    customer = { ...customer, pastOrders: { page: 2, size: 24, total: 30, orders: [past('9999-9999')] } }
    fireEvent.click(screen.getByRole('button', { name: t('List.tryAgain') }))
    await screen.findByRole('link', { name: '9999-9999' })
  })

  test('says when there is no such customer, and when the page could not be loaded', async () => {
    one.mockImplementation(() => problem(404))
    open('/customers/id-none')
    await screen.findByRole('heading', { level: 1, name: t('Page.notFound') })
    cleanup()
    one.mockImplementation(() => problem(500))
    open('/customers/id-amal')
    await says(t('Page.failed'))
    one.mockReset()
    fireEvent.click(screen.getByRole('button', { name: t('List.tryAgain') }))
    await screen.findByRole('heading', { level: 1, name: 'أمل مثال' })
  })
})
