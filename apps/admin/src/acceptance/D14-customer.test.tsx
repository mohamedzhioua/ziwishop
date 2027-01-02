// D14: staff find a customer and open their page with past orders. The built API answers on a database of its own, and made-up
// buyers buy there through the routes of the shop. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminCountriesSave, adminOrdersCancel, adminOrdersOne, adminProductsList } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { languages, rememberLanguage } from '../app/languages'
import { createAppRouter } from '../app/router'
import { api } from '../lib/api'
import { priceText } from '../lib/price'
import { buy } from './buy'

const shop = 'ziwi'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })
const format = createFormatter({ locale: 'en' })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 20_000 })
vi.setConfig({ testTimeout: 120_000, hookTimeout: 90_000 })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe(
  'the customers, from the database',
  { skip: running === null }, // no database answers
  () => {
    /** Four orders of Amal: one was cancelled, and one was bought in France. */
    const amal: { id: string; number: string }[] = []
    let sami: { id: string; number: string }

    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      await running!.fill('first', 'abc')
      const nothing = { amount: 0, currency: 'TND' } as const
      await adminCountriesSave({
        client: api,
        path: { shop, country: 'tn' },
        body: {
          ...{ version: null, delivery: { amount: 7000, currency: 'TND' }, freeFrom: null, returnDays: 15 },
          returnFee: nothing,
        },
        throwOnError: true,
      })
      const { data } = await adminProductsList({ client: api, path: { shop }, throwOnError: true })
      const code = data.products[0]!.colours[0]!.variants[0]!.code
      sami = await buy(running!.origin, code, 'Sami Exemple')
      await running!.run(`UPDATE order_address SET email = 'sami@example.com' WHERE order_id = '${sami.id}'`)
      for (const name of ['A. Exemple', 'Amal Exemple', 'Amal Exemple', 'Amal Exemple']) {
        amal.push(await buy(running!.origin, code, name))
      }
      // One cannot buy in France yet.
      await running!.run(`UPDATE "order" SET country = 'fr', currency = 'EUR' WHERE id = '${amal[1]!.id}'`)
      await running!.run(`UPDATE order_address SET email = 'AMAL@example.com' WHERE order_id = '${amal[0]!.id}'`)
      const orders = [amal[2]!.id]
      await adminOrdersCancel({
        client: api,
        path: { shop },
        body: { orders, reason: 'buyer-asked' },
        throwOnError: true,
      })
    })
    afterAll(() => running!.close())

    function open(address: string) {
      rememberLanguage('en')
      const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }))
      render(<RouterProvider router={router} />)
      return router
    }
    const rows = () =>
      within(screen.getByRole('table'))
        .getAllByRole('row')
        .slice(1)
        .map(({ textContent }) => textContent)
    const costOf = async ({ id }: { id: string }) =>
      (await adminOrdersOne({ client: api, path: { shop, id }, throwOnError: true })).data.costs.total

    test('finds one by a part of the e-mail address, and shows what they bought in each country, and every order', async () => {
      const router = open('/ziwi/customers')
      await screen.findByRole('link', { name: 'Amal Exemple' })
      // Whoever ordered last comes first.
      expect(rows()).toEqual([expect.stringContaining('amal@example.com'), expect.stringContaining('sami@example.com')])

      const field = screen.getByRole('searchbox', { name: t('Customers.search') })
      fireEvent.change(field, { target: { value: 'AMAL@' } })
      fireEvent.click(screen.getByRole('button', { name: t('Orders.find') }))
      await vi.waitFor(() => expect(rows()).toHaveLength(1), { timeout: 20_000 })
      const [first, french, , last] = amal as [(typeof amal)[0], (typeof amal)[0], (typeof amal)[0], (typeof amal)[0]]
      const [one, two, inFrance] = await Promise.all([costOf(first), costOf(last), costOf(french)])
      const inTunisia = priceText(format, { amount: one.amount + two.amount, currency: 'TND' })
      expect(inFrance.currency).toBe('EUR')
      for (const sum of [inTunisia, priceText(format, inFrance)]) expect(rows()[0]).toContain(sum)

      fireEvent.click(screen.getByRole('link', { name: 'Amal Exemple' }))
      await screen.findByRole('heading', { level: 1, name: 'Amal Exemple' })
      const bought = within(screen.getByRole('region', { name: t('Customers.bought') }))
      expect(bought.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
        `${t('Country.tn')} ${t('Customers.orders', { count: 2 })} ${inTunisia}`,
        `${t('Country.fr')} ${t('Customers.orders', { count: 1 })} ${priceText(format, inFrance)}`,
      ])
      // The newest first, also the one that was cancelled.
      expect(rows().map((row) => row.slice(0, 9))).toEqual(amal.map(({ number }) => number).reverse())
      expect(rows()[1]).toContain(t('Orders.is.cancelled'))

      // Who somebody is, and what was typed, stands nowhere but on the page.
      const kept = JSON.stringify([router.history.location, { ...localStorage }, { ...sessionStorage }])
      expect(kept).not.toMatch(/amal/i)
      expect(router.state.location.pathname).toBe(`/customers/${last.id}`)
    })

    test('leads from the page of any of their orders to the same page, and to no page for an order without an address', async () => {
      const [first, , , last] = amal
      open(`/ziwi/orders/${first!.id}`)
      fireEvent.click(await screen.findByRole('link', { name: t('Order.allOrders') }))
      await screen.findByRole('heading', { level: 1, name: 'Amal Exemple' })
      fireEvent.click(await screen.findByRole('link', { name: last!.number }))
      await screen.findByRole('heading', { level: 1, name: new RegExp(last!.number) })

      cleanup()
      await running!.run(`DELETE FROM order_address WHERE order_id = '${sami.id}'`)
      open(`/ziwi/orders/${sami.id}`)
      await screen.findByText(t('Order.noAddress'))
      expect(screen.queryByRole('link', { name: t('Order.allOrders') })).toBeNull()
      cleanup()
      open(`/ziwi/customers/${sami.id}`)
      await screen.findByRole('heading', { level: 1, name: t('Page.notFound') })
    })
  },
)
