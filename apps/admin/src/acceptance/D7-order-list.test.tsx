// D7: the order list has tabs with counts, and one action works on many orders. The built API answers on a database of its own,
// and made-up buyers buy there through the routes of the shop. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import {
  adminOrdersCancel,
  adminOrdersConfirm,
  adminOrdersList,
  adminProductsList,
  adminCountriesSave,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { languages, rememberLanguage } from '../app/languages'
import { createAppRouter } from '../app/router'
import { api } from '../lib/api'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 20_000 })
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom knows these and none of their functions.
  Element.prototype.scrollIntoView = vi.fn()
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
  vi.unstubAllGlobals()
})

/** Somebody that nobody is called, who buys so many pieces of a size in Tunisia. It gives back the number of the order. */
async function buy(code: string, pieces: number, name: string) {
  let cookie = ''
  const ask = async (method: string, path: string, body?: object) => {
    const answer = await fetch(`${running!.origin}/api/shop${path}?country=tn&language=ar`, {
      method,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(cookie && { cookie }) },
      body: body && JSON.stringify(body),
    })
    if (!answer.ok) throw new Error(`${path}: ${await answer.text()}`)
    cookie = answer.headers.getSetCookie()[0]?.split(';')[0] ?? cookie
    return (await answer.json()) as { key: string; seen: string; number: string }
  }
  await ask('POST', '/bag/lines', { code, pieces })
  const { key, seen } = await ask('PUT', '/bag/checkout')
  const { number } = await ask('POST', '/orders', {
    ...{ key, seen, wayToPay: 'cash', name, email: 'amal@example.com', phone: '+216 00 000 000' },
    ...{ addressLine1: '12 rue Exemple', town: 'Exempleville', addressLine2: null, postcode: null },
  })
  return number
}

describe(
  'the order list, from the database',
  { skip: running === null }, // no database answers
  () => {
    const numbers: string[] = []
    let product: { id: string; variantId: string; code: string }

    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      await running!.fill('first', 'abc')
      const nothing = { amount: 0, currency: 'TND' } as const
      await adminCountriesSave({
        client: api,
        path: { country: 'tn' },
        body: { version: null, delivery: nothing, freeFrom: nothing, returnDays: 30, returnFee: nothing },
        throwOnError: true,
      })
      const { data } = await adminProductsList({ client: api, throwOnError: true })
      const [variant] = data.products[0]!.colours[0]!.variants
      product = { id: data.products[0]!.id, variantId: variant!.id, code: variant!.code }
      for (const name of ['Amal Exemple', 'أمل مثال', 'Sami Exemple', 'Lina Exemple']) {
        numbers.push(await buy(product.code, 2, name))
      }
    })
    afterAll(() => running!.close())

    function open(address: string) {
      rememberLanguage('en')
      render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [address] }))} />)
    }
    const tabs = () =>
      within(screen.getByRole('navigation', { name: t('Orders.tabs') }))
        .getAllByRole('link')
        .map(({ textContent }) => textContent)
    const listed = () => screen.queryAllByRole('rowheader').map(({ textContent }) => textContent.slice(0, 9))
    const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
    const choose = async (name: string) => fireEvent.click(await screen.findByRole('checkbox', { name }))
    const counted = (all: number, toConfirm: number, toSend: number, cancelled: number) => [
      `${t('Orders.tab.all')} (${all})`,
      `${t('Orders.tab.to-confirm')} (${toConfirm})`,
      `${t('Orders.tab.to-send')} (${toSend})`,
      `${t('Orders.tab.cancelled')} (${cancelled})`,
    ]

    test('has tabs with counts, confirms and cancels many at once, and names the one that somebody else was faster with', async () => {
      const [first, second, third, last] = numbers as [string, string, string, string]
      open('/orders?tab=to-confirm')
      await screen.findByRole('rowheader', { name: new RegExp(first) })
      // The one that waits longest comes first.
      expect(listed()).toEqual(numbers)
      expect(tabs()).toEqual(counted(4, 4, 0, 0))
      expect(screen.getByText('أمل مثال')).toBeDefined()

      // Somebody else calls the second buyer meanwhile.
      const { data } = await adminOrdersList({ client: api, query: { number: second }, throwOnError: true })
      await adminOrdersConfirm({ client: api, body: { orders: [data.orders[0]!.id] }, throwOnError: true })
      for (const number of [first, second]) await choose(number)
      await press(t('Orders.act.confirm'))
      await screen.findByText(t('Orders.done.confirm', { count: 1 }))
      expect(screen.getByRole('list', { name: t('Orders.notDone') }).textContent).toContain(
        `${second} ${t('Orders.why.is-confirmed')}`,
      )
      expect(listed()).toEqual([third, last])
      expect(tabs()).toEqual(counted(4, 2, 2, 0))

      await choose(t('Orders.chooseAll'))
      await press(t('Orders.act.cancel', { count: 2 }))
      const question = within(await screen.findByRole('alertdialog'))
      fireEvent.click(question.getByRole('radio', { name: t('Orders.reasons.not-confirmed') }))
      fireEvent.click(question.getByRole('button', { name: t('Orders.act.cancel', { count: 2 }) }))
      await screen.findByText(t('Orders.done.cancel', { count: 2 }))
      await screen.findByText(t('Orders.none.to-confirm'))
      expect(tabs()).toEqual(counted(4, 0, 2, 2))
    })

    test('a count that is refused because pieces are promised leads to the orders that hold this size', async () => {
      const [first, second] = numbers as [string, string]
      open(`/products/${product.id}`)
      const stock = within(await screen.findByRole('region', { name: t('Stock.title') }))
      fireEvent.click(stock.getByRole('radio', { name: t('Stock.counted') }))
      const field = stock.getAllByRole('textbox').find((one) => one.id === `stock-typed-${product.variantId}`)!
      expect(stock.queryByRole('link', { name: t('Orders.holders') })).toBeNull()
      // Ten were there, and two orders hold two each.
      fireEvent.change(field, { target: { value: '3' } })
      fireEvent.click(stock.getByRole('button', { name: t('Form.save') }))
      const link = await stock.findByRole<HTMLAnchorElement>('link', { name: t('Orders.holders') })
      // What was typed stays: the list opens beside it.
      expect(link.target).toBe('_blank')
      const address = link.getAttribute('href')!
      expect(address).toBe(`/orders?variant=${product.variantId}`)

      cleanup()
      open(address)
      await screen.findByRole('rowheader', { name: new RegExp(first) })
      // The newest first, and none that is cancelled.
      expect(listed()).toEqual([second, first])
      expect(screen.getAllByText(t('Orders.ofThisSize', { count: 2 }))).toHaveLength(2)
      expect(screen.getByRole('main').textContent).toContain(product.code)

      // Nobody holds it any more.
      const { data } = await adminOrdersList({
        client: api,
        query: { variant: product.variantId },
        throwOnError: true,
      })
      const orders = data.orders.map(({ id }) => id)
      await adminOrdersCancel({ client: api, body: { orders, reason: 'no-piece' }, throwOnError: true })
      cleanup()
      open(address)
      await screen.findByText(t('Orders.noneHolds'))
    })
  },
)
