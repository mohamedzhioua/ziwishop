// D8: the page of an order has one next action and a history. The built API answers on a database of its own, and made-up buyers
// buy there through the routes of the shop. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import {
  adminCountriesSave,
  adminOrdersList,
  adminOrdersOne,
  adminPaymentsReceived,
  adminProductsList,
  type AdminOrder,
} from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { languages, rememberLanguage } from '../app/languages'
import { createAppRouter } from '../app/router'
import { api } from '../lib/api'
import { priceText } from '../lib/price'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })
const format = createFormatter({ locale: 'en' })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 20_000 })
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 })

beforeEach(() => {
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
  vi.unstubAllGlobals()
})

/** Somebody that nobody is called, who buys two pieces of a size in Tunisia and reads the shop in Arabic. */
async function buy(code: string, name: string) {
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
  await ask('POST', '/bag/lines', { code, pieces: 2 })
  const { key, seen } = await ask('PUT', '/bag/checkout')
  const { number } = await ask('POST', '/orders', {
    ...{ key, seen, wayToPay: 'cash', name, email: 'amal@example.com', phone: '+216 00 000 000' },
    ...{ addressLine1: '12 rue Exemple', town: 'Exempleville', addressLine2: null, postcode: null },
  })
  const { data } = await adminOrdersList({ client: api, query: { number }, throwOnError: true })
  return { number, id: data.orders[0]!.id }
}

const orderNow = async (id: string) => (await adminOrdersOne({ client: api, path: { id }, throwOnError: true })).data

describe(
  'the page of an order, from the database',
  { skip: running === null }, // no database answers
  () => {
    let code: string

    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      await running!.fill('first', 'abc')
      await adminCountriesSave({
        client: api,
        path: { country: 'tn' },
        body: {
          version: null,
          delivery: { amount: 7000, currency: 'TND' },
          freeFrom: null,
          returnDays: 30,
          returnFee: { amount: 5000, currency: 'TND' },
        },
        throwOnError: true,
      })
      const { data } = await adminProductsList({ client: api, throwOnError: true })
      code = data.products[0]!.colours[0]!.variants[0]!.code
    })
    afterAll(() => running!.close())

    function open(address: string) {
      rememberLanguage('en')
      render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [address] }))} />)
    }
    const part = (name: string) => screen.getByRole('region', { name })
    const stand = () => within(part(t('Order.stand')))
    const buttons = () =>
      stand()
        .queryAllByRole('button')
        .map(({ textContent }) => textContent)
    const press = (name: string) => fireEvent.click(stand().getByRole('button', { name }))
    const history = () =>
      within(part(t('Order.history')))
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent)
    const price = (amount: number) => priceText(format, { amount, currency: 'TND' })
    /** The words of an event with its time, as the page shows them. */
    const lines = ({ history, cancelReason }: AdminOrder) =>
      history.map(({ event, moment }) =>
        [
          t(`Order.event.${event}`),
          format.dateTime(new Date(moment), { dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'latn' }),
          ...(event === 'cancelled' ? [t(`Orders.reasons.${cancelReason!}`)] : []),
        ].join(' '),
      )

    test('leads from the list to an order, confirms it, hears that a colleague was faster, and tells all of it in the history', async () => {
      const { number, id } = await buy(code, 'أمل مثال')
      // No mail server stands behind this test, so the e-mail is given up. That is a line of the history too.
      await vi.waitFor(async () => expect((await orderNow(id)).history).toHaveLength(2), {
        timeout: 60_000,
        interval: 500,
      })
      open('/orders')
      fireEvent.click(await screen.findByRole('link', { name: number }))
      await screen.findByRole('heading', { level: 1, name: new RegExp(number) })

      const [line] = (await orderNow(id)).lines
      const bought = part(t('Order.bought')).textContent
      for (const word of [line!.name, line!.colour, line!.size, price(line!.price.amount)]) {
        expect(bought).toContain(word)
      }
      expect(bought).toContain(price(2 * line!.price.amount + 7000))
      const customer = within(part(t('Orders.customer')))
      expect(customer.getByText('أمل مثال').tagName).toBe('BDI')
      expect(customer.getByRole<HTMLAnchorElement>('link', { name: '+216 00 000 000' }).href).toBe('tel:+21600000000')
      expect(customer.getByText('amal@example.com')).toBeDefined()
      expect(customer.getByText(languages.ar.name)).toBeDefined()
      expect(part(t('Order.return')).textContent).toContain(t('Order.returnFee', { fee: price(5000) }))

      // The next thing to do comes first, and what else can be done beside it.
      const act = (name: keyof (typeof languages)['en']['texts']['Orders']['act']) =>
        t(`Orders.act.${name}`, { count: 1 })
      expect(buttons()).toEqual([act('confirm'), act('money-received'), act('cancel')])
      press(act('confirm'))
      await screen.findByText(t('Orders.done.confirm', { count: 1 }))
      expect(buttons()).toEqual([act('money-received'), act('cancel')])

      await adminPaymentsReceived({ client: api, body: { orders: [id] }, throwOnError: true })
      press(act('money-received'))
      await screen.findByText(t('Orders.why.is-paid'))
      expect(buttons()).toEqual([act('money-taken-back')])

      press(act('money-taken-back'))
      await screen.findByText(t('Orders.done.money-taken-back', { count: 1 }))
      press(act('cancel'))
      const question = within(await screen.findByRole('alertdialog'))
      fireEvent.click(question.getByRole('radio', { name: t('Orders.reasons.buyer-asked') }))
      fireEvent.click(question.getByRole('button', { name: act('cancel') }))
      await screen.findByText(t('Orders.done.cancel', { count: 1 }))
      expect(buttons()).toEqual([])

      const now = await orderNow(id)
      expect(now.history.map(({ event }) => event)).toEqual([
        ...['cancelled', 'not-paid', 'paid', 'confirmed', 'mail-given-up', 'ordered'],
      ])
      expect(history()).toEqual(lines(now))
    })

    test('an order from before addresses and rules were kept says so, and can be worked on', async () => {
      const { number, id } = await buy(code, 'Sami Exemple')
      await running!.run(`DELETE FROM order_address WHERE order_id = '${id}'`)
      await running!.run(`UPDATE "order" SET return_days = 0 WHERE id = '${id}'`)
      open(`/orders/${id}`)
      await screen.findByRole('heading', { level: 1, name: new RegExp(number) })
      expect(part(t('Orders.customer')).textContent).toContain(t('Order.noAddress'))
      expect(part(t('Order.return')).textContent).toContain(t('Order.noRule'))
      press(t('Orders.act.confirm'))
      await screen.findByText(t('Orders.done.confirm', { count: 1 }))
    })

    test('an address that no order has says that there is no such page', async () => {
      for (const id of ['01234567-89ab-4def-8123-456789abcdef', 'none']) {
        open(`/orders/${id}`)
        expect(await screen.findByRole('heading', { level: 1, name: t('Page.notFound') })).toBeDefined()
        cleanup()
      }
    })
  },
)
