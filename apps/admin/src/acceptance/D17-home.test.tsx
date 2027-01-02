// D17: Home with tasks and four numbers. The built API answers on a database of its own, and made-up buyers buy there through
// the routes of the shop. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminCountriesSave, adminOrdersConfirm, adminProductsList, type Country } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { shop } from '../first-shop'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { languages, rememberLanguage } from '../app/languages'
import { createAppRouter } from '../app/router'
import { api } from '../lib/api'
import { priceText } from '../lib/price'
import { buy } from './buy'

// No mail server is set, so the e-mail of each purchase is given up.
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
  'Home, from the database',
  { skip: running === null }, // no database answers
  () => {
    let code: string
    let price: number

    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      await running!.fill('first', 'abc')
      const { data } = await adminProductsList({ client: api, path: { shop }, throwOnError: true })
      const [variant] = data.products[0]!.colours[0]!.variants
      code = variant!.code
      price = variant!.prices.find(({ currency }) => currency === 'TND')!.amount!
      // Enough of each size, so that none is low before the test says so.
      await running!.run('UPDATE stock SET low_level = 0')
    })
    afterAll(() => running!.close())

    async function open() {
      cleanup()
      rememberLanguage('en')
      render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/'] }))} />)
      await screen.findByRole('region', { name: t('Home.numbers') })
      await numbers().findByText(t('Home.orders'))
    }
    const part = (name: string) => within(screen.getByRole('region', { name }))
    const numbers = () => part(t('Home.numbers'))
    const tasks = () => part(t('Home.tasks'))
    const said = (name: string) => numbers().getByText(name).parentElement!.textContent
    const saveRule = async (country: Country, currency: 'TND' | 'EUR' | 'GBP') =>
      adminCountriesSave({
        client: api,
        path: { shop, country },
        body: {
          ...{ version: null, delivery: { amount: 7000, currency }, freeFrom: null, returnDays: 15 },
          returnFee: { amount: 0, currency },
        },
        throwOnError: true,
      })

    test('says what is still to do in a new shop, and calmly that there is nothing once it is done', async () => {
      await open()
      const link = await tasks().findByRole('link')
      expect(link.textContent).toBe(t('Home.withoutRule', { count: 3 }))
      for (const country of ['tn', 'fr', 'gb'] as const) {
        expect(tasks().getByRole('listitem').textContent).toContain(t(`Country.${country}`))
      }
      fireEvent.click(link)
      await screen.findByRole('heading', { level: 1, name: t('Menu.settings') })

      await saveRule('tn', 'TND')
      await saveRule('fr', 'EUR')
      await saveRule('gb', 'GBP')
      await open()
      await tasks().findByText(t('Home.nothing'))
      expect(tasks().queryByRole('link')).toBeNull()
    })

    test('each task leads to its page, which says the same number', async () => {
      const first = await buy(running!.origin, code, 'Amal Exemple')
      await buy(running!.origin, code, 'Sami Exemple')
      await buy(running!.origin, code, 'Lina Exemple')
      await adminOrdersConfirm({ client: api, path: { shop }, body: { orders: [first.id] }, throwOnError: true })
      await running!.run(
        `UPDATE stock SET low_level = 1000000 WHERE variant_id IN (SELECT id FROM variant ORDER BY id LIMIT 4)`,
      )
      // The list of work gives up one e-mail after the other.
      await vi.waitFor(
        async () => {
          await open()
          expect((await tasks().findAllByRole('link')).map(({ textContent }) => textContent)).toEqual([
            t('Home.toConfirm', { count: 2 }),
            expect.stringMatching(/^[23] /),
            t('Home.lowStock', { count: 4 }),
          ])
        },
        { timeout: 60_000, interval: 1000 },
      )

      fireEvent.click(tasks().getByRole('link', { name: t('Home.toConfirm', { count: 2 }) }))
      await screen.findByRole('table')
      expect(screen.getByRole('link', { current: 'page', name: /To confirm/ }).textContent).toContain('(2)')
      expect(screen.getAllByRole('rowheader')).toHaveLength(2)

      await open()
      fireEvent.click(await tasks().findByRole('link', { name: t('Home.lowStock', { count: 4 }) }))
      expect(await screen.findAllByRole('rowheader')).toHaveLength(4)

      await open()
      const unread = (await tasks().findAllByRole('link'))[1]!
      const count = Number.parseInt(unread.textContent)
      fireEvent.click(unread)
      await screen.findByText(t('Orders.withoutEmail'))
      expect(await screen.findAllByRole('rowheader')).toHaveLength(count)
    })

    test('four numbers of a country, beside those of the 30 days before', async () => {
      // One of the three was bought in the 30 days before, and one more is older than both.
      const old = await buy(running!.origin, code, 'Amal Exemple')
      await running!.run(`UPDATE "order" SET ordered_at = now() - interval '70 days' WHERE id = '${old.id}'`)
      await running!.run(
        `UPDATE "order" SET ordered_at = now() - interval '40 days'
         WHERE id = (SELECT id FROM "order" WHERE ordered_at > now() - interval '1 day' LIMIT 1)`,
      )
      const order = 2 * price + 7000
      const tnd = (amount: number) => priceText(format, { amount, currency: 'TND' })
      const before = (value: string) => t('Home.before', { value })
      const double = t('Home.higher', { percent: '100%' })

      await open()
      expect(said(t('Home.orders'))).toBe(`${t('Home.orders')} 2 ${before('1')} ${double}`)
      expect(said(t('Home.sales'))).toBe(`${t('Home.sales')} ${tnd(2 * order)} ${before(tnd(order))} ${double}`)
      expect(said(t('Home.average'))).toBe(
        `${t('Home.average')} ${tnd(order)} ${before(tnd(order))} ${t('Home.unchanged')}`,
      )
      expect(said(t('Home.pieces'))).toBe(`${t('Home.pieces')} 4 ${before('2')} ${double}`)

      fireEvent.click(numbers().getByRole('link', { name: t('Country.fr') }))
      await vi.waitFor(
        () => expect(said(t('Home.orders'))).toBe(`${t('Home.orders')} 0 ${t('Home.noneBefore')}`),
        20_000,
      )
      expect(said(t('Home.sales'))).toContain(priceText(format, { amount: 0, currency: 'EUR' }))
      expect(said(t('Home.average'))).toBe(`${t('Home.average')} ${t('Home.noOrder')} ${t('Home.noneBefore')}`)
    })
  },
)
