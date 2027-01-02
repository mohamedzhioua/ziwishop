// D9: a note is for staff alone, or goes to the customer as an e-mail that staff have seen. The built API answers on a database of
// its own, a made-up buyer buys there through the routes of the shop, and a mail server of the test takes every e-mail.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminCountriesSave, adminNotesAll, adminOrdersCancel, adminProductsList } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { mailReceiver, opened } from '../../../api/test/support/taken-mail.mjs'
import { languages, rememberLanguage } from '../app/languages'
import { createAppRouter } from '../app/router'
import { api } from '../lib/api'
import { buy } from './buy'

const shop = 'ziwi'

const receiver = await mailReceiver()
const running = await startApi({ MAIL_URL: receiver.url, MAIL_FROM: 'ZIWI <orders@shop.example>' })
const t = createTranslator({ locale: 'en', messages: languages.en.texts })

// Asks the network, and the whole check may keep the computer busy.
const SOON = { timeout: 60_000, interval: 250 }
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
afterAll(() => receiver.close())

describe(
  'the notes of an order, from the database',
  { skip: running === null }, // no database answers
  () => {
    let code: string

    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      await running!.fill('first', 'abc')
      const nothing = { amount: 0, currency: 'TND' } as const
      await adminCountriesSave({
        client: api,
        path: { shop, country: 'tn' },
        body: { version: null, delivery: nothing, freeFrom: nothing, returnDays: 15, returnFee: nothing },
        throwOnError: true,
      })
      const { data } = await adminProductsList({ client: api, path: { shop }, throwOnError: true })
      code = data.products[0]!.colours[0]!.variants[0]!.code
    })
    afterAll(() => running!.close())

    async function open(id: string) {
      rememberLanguage('en')
      render(
        <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi/orders/${id}`] }))} />,
      )
      await screen.findByRole('region', { name: t('Notes.title') })
    }
    const notes = () => within(screen.getByRole('region', { name: t('Notes.title') }))
    const listed = () => notes().queryAllByRole('listitem')
    const type = (name: string, value: string) =>
      fireEvent.change(notes().getByRole('textbox', { name }), { target: { value } })
    /** For a moment after the buttons have changed, no press counts. */
    async function press(name: string) {
      const button = await notes().findByRole('button', { name })
      await vi.waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'), SOON)
      fireEvent.click(button)
    }
    const emails = () => receiver.received.map(opened)
    const kept = async (id: string) =>
      (await adminNotesAll({ client: api, path: { shop, id }, throwOnError: true })).data.notes

    test('keeps one for staff alone, shows one for the customer as its e-mail, and sends exactly that', async () => {
      const { id, number } = await buy(running!.origin, code, 'Amal Exemple')
      // The e-mail of the purchase.
      await vi.waitFor(() => expect(emails()).toHaveLength(1), SOON)
      await open(id)
      expect(await notes().findByText(t('Notes.none'))).toBeDefined()

      type(t('Notes.note'), 'Rang twice, nobody answered')
      await press(t('Notes.keep'))
      await notes().findByText(t('Notes.said.kept'))
      expect(listed().map(({ textContent }) => textContent)).toEqual([
        expect.stringMatching(new RegExp(`^${t('Notes.staff')}.*Rang twice, nobody answered$`)),
      ])

      fireEvent.click(notes().getByRole('radio', { name: new RegExp(`^${t('Notes.customer')}`) }))
      type(t('Notes.message'), 'We called you.\nPlease call us back.')
      await press(t('Notes.look'))
      const frame = await notes().findByTitle<HTMLIFrameElement>(t('Notes.frame'))
      expect(frame.getAttribute('sandbox')).toBe('')
      // No link of the e-mail opens in its place.
      expect(frame.srcdoc).toContain('<head><base target="_blank" />')
      expect(notes().getByText('amal@example.com')).toBeDefined()
      expect(emails()).toHaveLength(1)
      expect(await kept(id)).toHaveLength(1)

      await press(t('Notes.send'))
      await notes().findByText(t('Notes.said.onItsWay'))
      await vi.waitFor(() => expect(emails()).toHaveLength(2), SOON)
      const [, email] = emails()
      expect(receiver.received[1]!.to).toEqual(['amal@example.com'])
      expect(email!.header('subject')[0]).toContain(number)
      // What was looked at is what arrived, and nothing of the other note is in it.
      const looked = new DOMParser().parseFromString(frame.srcdoc, 'text/html').body.textContent
      const arrived = new DOMParser().parseFromString(email!.html, 'text/html').body.textContent
      const words = (text: string) => text.replaceAll(/\s+/g, ' ').trim()
      expect(words(arrived)).toBe(words(looked))
      expect(arrived).toContain('Please call us back.')
      expect(receiver.received.some(({ raw }) => raw.includes('Rang twice'))).toBe(false)

      await vi.waitFor(async () => expect((await kept(id))[0]!.email?.state).toBe('sent'), SOON)
      cleanup()
      await open(id)
      await notes().findByText(t('Notes.email.sent'), { exact: false })
      expect(listed()).toHaveLength(2)
      expect(listed()[0]!.textContent).toContain(t('Notes.customer'))
      expect(listed()[1]!.textContent).not.toContain(t('Notes.email.sent'))
    })

    test('a colleague cancels while somebody looks: nothing goes out before they have looked again', async () => {
      const { id } = await buy(running!.origin, code, 'Sami Exemple')
      await vi.waitFor(() => expect(emails()).toHaveLength(3), SOON)
      await open(id)
      fireEvent.click(await notes().findByRole('radio', { name: new RegExp(`^${t('Notes.customer')}`) }))
      type(t('Notes.message'), 'Your parcel leaves tomorrow.')
      await press(t('Notes.look'))
      await notes().findByTitle(t('Notes.frame'))
      await adminOrdersCancel({
        client: api,
        path: { shop },
        body: { orders: [id], reason: 'other' },
        throwOnError: true,
      })

      await press(t('Notes.send'))
      await notes().findByText(t('Notes.said.changed'))
      expect(await kept(id)).toEqual([])
      // The order itself is read again too, so that they see why.
      expect((await screen.findAllByText(t('Order.event.cancelled'))).length).toBeGreaterThan(0)

      await press(t('Notes.back'))
      const field = notes().getByRole<HTMLTextAreaElement>('textbox', { name: t('Notes.message') })
      expect(field.value).toBe('Your parcel leaves tomorrow.')
      type(t('Notes.message'), 'We cancelled your order.')
      await press(t('Notes.look'))
      await notes().findByTitle(t('Notes.frame'))
      await press(t('Notes.send'))
      await notes().findByText(t('Notes.said.onItsWay'))
      await vi.waitFor(() => expect(emails()).toHaveLength(4), SOON)
      expect(emails()[3]!.text).toContain('We cancelled your order.')
      expect(receiver.received.some(({ raw }) => raw.includes('leaves tomorrow'))).toBe(false)
    })

    test('an order without an address has notes for staff alone, and says why', async () => {
      const { id } = await buy(running!.origin, code, 'Lina Exemple')
      await running!.run(`DELETE FROM order_address WHERE order_id = '${id}'`)
      await open(id)
      expect(await notes().findByText(t('Notes.noAddress'))).toBeDefined()
      expect(notes().queryAllByRole('radio')).toEqual([])
      type(t('Notes.note'), 'From before addresses were kept')
      await press(t('Notes.keep'))
      await notes().findByText(t('Notes.said.kept'))
      expect(await kept(id)).toEqual([
        expect.objectContaining({ text: 'From before addresses were kept', email: null }),
      ])
    })
  },
)
