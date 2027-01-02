// R9: two admins at once, each with another shop, never save into each other, and neither shows a word of the other. The built API
// answers on a database of its own. Both shops sell a coat at the same address, with the same size and the same code. How one goes
// from shop to shop in a real browser, also with its own buttons, is in `apps/storefront/test/admin-two-shops.test.mjs`.
import { createMemoryHistory, RouterProvider, type AnyRoute } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, within } from '@testing-library/react'
import { adminProductsAdd, adminProductsOne, adminProductsSave, adminSizesSave } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { languages, rememberLanguage } from '../app/languages'
import { api } from '../lib/api'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 20_000 })
vi.setConfig({ testTimeout: 120_000, hookTimeout: 90_000 })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  rememberLanguage('en')
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe(
  'two tabs with two shops',
  { skip: running === null }, // no database answers
  () => {
    const shops = ['alpha', 'bravo'] as const
    type Address = (typeof shops)[number]
    const coats = {} as Record<Address, string>
    const otherThan = (shop: Address) => (shop === 'alpha' ? 'bravo' : 'alpha')

    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      for (const shop of shops) {
        // Until slice 7 of plan 12 there is no command that opens a shop.
        await running!.run(`WITH opened AS (INSERT INTO shop (address) VALUES ('${shop}') RETURNING id),
          bar AS (INSERT INTO bar (shop_id) SELECT id FROM opened)
          INSERT INTO stock_place (shop_id) SELECT id FROM opened`)
        const sent = { client: api, path: { shop }, throwOnError: true } as const
        const { data: list } = await adminSizesSave({ ...sent, body: { sizes: [{ name: 'S' }] } })
        const texts = (['ar', 'fr', 'en'] as const).map((language) => ({
          ...{ language, name: language === 'en' ? `Coat of ${shop}` : null, description: null },
        }))
        const { data: coat } = await adminProductsAdd({ ...sent, body: { texts } })
        const prices = coat.currencies.map((currency) => ({ currency, amount: shop === 'alpha' ? 11_000 : 22_000 }))
        const variants = [{ sizeId: list.sizes[0]!.id, code: 'COAT-S', prices }]
        const colours = [{ texts: texts.map(({ language, name }) => ({ language, name })), variants }]
        await adminProductsSave({
          ...sent,
          path: { shop, id: coat.id },
          body: { version: coat.version, texts, colours },
        })
        coats[shop] = coat.id
      }
      await running!.run(`UPDATE colour SET address = 'coat'`)
    })
    afterAll(() => running!.close())

    /** As long as it is there, a save waits in it, until the one of the other tab is on its way too. */
    let meeting: { came: () => void; isComplete: Promise<void> } | undefined

    /** A tab of the browser. It loads the whole program anew, so it shares nothing with another one that this page does not. */
    async function openTab(address: string) {
      vi.resetModules()
      // Outside of a built admin the router notes itself here, for the hot reload of `vite dev`. It would change the tab before.
      Reflect.deleteProperty(window, '__TSR_ROUTER__')
      const [{ createAppRouter }, own] = await Promise.all([import('../app/router'), import('../lib/api')])
      const asked: string[] = []
      own.api.setConfig({
        baseUrl: running!.origin,
        fetch: async (input, init) => {
          const request = new Request(input, init)
          asked.push(new URL(request.url).pathname)
          if (request.method === 'PUT' && meeting) {
            meeting.came()
            await meeting.isComplete
          }
          return fetch(request)
        },
      })
      const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }))
      // A page that is loaded later would come out of the program of the tab that was opened last.
      await Promise.all(
        Object.values({ ...router.routesById } as Record<string, AnyRoute>).map(async (route) =>
          router.loadRouteChunk(route),
        ),
      )
      const { container } = render(<RouterProvider router={router} />)
      const tab = within(container)
      /** Everything that somebody can read there, also in the fields. */
      const words = () =>
        [
          container.textContent,
          ...[...container.querySelectorAll('input, textarea')].map((field) => 'value' in field && field.value),
        ].join(' ')
      return { tab, asked, words }
    }
    type Tab = Awaited<ReturnType<typeof openTab>>['tab']
    const price = (tab: Tab) =>
      tab.findByRole<HTMLInputElement>('textbox', { name: `${t('Variants.price', { currency: 'TND' })} S` })
    const typePrice = async (tab: Tab, value: string) => fireEvent.change(await price(tab), { target: { value } })
    const save = (tab: Tab) => fireEvent.click(tab.getAllByRole('button', { name: t('Form.save') })[0]!)
    /** What the API holds now: the price of both. */
    const kept = () =>
      Promise.all(
        shops.map(async (shop) => {
          const { data } = await adminProductsOne({ client: api, path: { shop, id: coats[shop] }, throwOnError: true })
          return data.colours[0]!.variants[0]!.prices.find(({ currency }) => currency === 'TND')!.amount
        }),
      )

    test('each saves into its own shop, in turn and at the same time, and shows nothing of the other', async () => {
      const one = await openTab(`/alpha/products/${coats.alpha}`)
      const two = await openTab(`/bravo/products/${coats.bravo}`)
      expect((await price(one.tab)).value).toBe('11.000')
      expect((await price(two.tab)).value).toBe('22.000')

      await typePrice(one.tab, '12')
      save(one.tab)
      await one.tab.findByText(t('Form.saved'))
      expect(await kept()).toEqual([12_000, 22_000])
      await typePrice(two.tab, '23')
      save(two.tab)
      await two.tab.findByText(t('Form.saved'))
      expect(await kept()).toEqual([12_000, 23_000])

      await typePrice(one.tab, '13')
      await typePrice(two.tab, '24')
      let saves = 0
      let resolve = () => {}
      const isComplete = new Promise<void>((done) => (resolve = done))
      meeting = { came: () => void (++saves === 2 && resolve()), isComplete }
      save(one.tab)
      save(two.tab)
      await isComplete
      meeting = undefined
      await one.tab.findByText(t('Form.saved'))
      await two.tab.findByText(t('Form.saved'))
      expect(await kept()).toEqual([13_000, 24_000])

      // The list, from the menu.
      for (const { tab } of [one, two]) fireEvent.click(tab.getAllByRole('link', { name: t('Menu.products') })[0]!)
      for (const [shop, { tab, asked, words }] of [
        ['alpha', one],
        ['bravo', two],
      ] as const) {
        const coat = await tab.findByRole<HTMLAnchorElement>('link', { name: `Coat of ${shop}` })
        expect(coat.pathname).toBe(`/${shop}/products/${coats[shop]}`)
        expect(words()).toContain(shop)
        expect(words()).not.toMatch(new RegExp(String.raw`\b${otherThan(shop)}\b`))
        expect(asked.filter((path) => !path.startsWith(`/api/admin/${shop}/`))).toEqual([])
        expect(asked.length).toBeGreaterThan(5)
      }
    })

    test('a product of one shop is not there in the other', async () => {
      const { tab, words } = await openTab(`/bravo/products/${coats.alpha}`)
      await tab.findByRole('heading', { level: 1, name: t('Page.notFound') })
      expect(words()).not.toContain('Coat')
    })

    test('a tab that goes from one shop to the other and back takes nothing with it', async () => {
      for (const shop of ['alpha', 'bravo', 'alpha'] as const) {
        cleanup()
        const { tab, words } = await openTab(`/${shop}/products`)
        await tab.findByRole('link', { name: `Coat of ${shop}` })
        expect(document.title).toBe(`${shop} | ${t('Shell.title')}`)
        expect(words()).not.toMatch(new RegExp(String.raw`\b${otherThan(shop)}\b`))
        // What the browser keeps for both of them names no shop.
        expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])).not.toMatch(/alpha|bravo/)
      }
    })
  },
)
