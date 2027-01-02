// R9 and the way between two shops, as staff go it in a real browser: the list of shops, one shop, the other, and back, also with
// the buttons of the browser and in two tabs. The built admin asks the built API, on a database of its own. Both shops sell a coat
// with the same size and the same code. No answer of the API is written by hand here.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../api/test/support/running-api.mjs'
import { startAdmin } from './admin.mjs'
import { openBrowser } from './browser.mjs'

// The API answers only the web pages that it knows by their address, so the admin comes first.
const admin = await startAdmin()
const api = await startApi({ CORS_ORIGINS: admin.origin })

const shops = ['alpha', 'bravo']
const otherThan = { alpha: 'bravo', bravo: 'alpha' }
const shopIn = (address) => new URL(address).pathname.split('/')[1]

describe('the admin with two shops in a real browser', { skip: api === null && 'no database answers' }, () => {
  const browsers = []
  let staff
  /** The coat of each shop. */
  const coats = {}
  /** The questions that did not go to the shop of the page that asked. */
  const strayed = []

  before(async () => {
    for (const shop of shops) coats[shop] = await openShop(shop)
    staff = await openStaff()
  })
  after(async () => {
    for (const browser of browsers) await browser.close()
    admin.stop()
    await api.close()
  })

  /** Somebody at a browser of their own. */
  async function openStaff(options) {
    const browser = await openBrowser(options)
    browsers.push(browser)
    const context = await browser.newContext({ locale: 'en' })
    context.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    // The page itself says where it stood when it asked. Seen from outside, one that was kept has its old address for a moment.
    context.on('console', (line) => line.text().startsWith('Strayed: ') && strayed.push(line.text()))
    await context.addInitScript(() => {
      const { fetch, location } = globalThis
      globalThis.fetch = (request) => {
        const { pathname } = new URL(request.url)
        const isOfItsShop = pathname.startsWith(`/api/admin/${location.pathname.split('/')[1]}/`)
        if (!isOfItsShop && !['/api/admin/shops', '/api/health/live'].includes(pathname)) {
          globalThis.console.warn(`Strayed: ${pathname} from ${location.pathname}`)
        }
        return fetch(request)
      }
    })
    // The admin asks the API at the address that its build wrote down. Here every question goes to the API of this test.
    await context.route(
      ({ origin }) => origin !== admin.origin,
      (route) => {
        const { pathname, search } = new URL(route.request().url())
        return route.continue({ url: `${api.origin}${pathname}${search}` })
      },
    )
    return context
  }

  async function ask(shop, method, path, body) {
    const response = await fetch(`${api.origin}/api/admin/${shop}/${path}`, {
      method,
      headers: body && { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`${method} ${path} of ${shop}: ${await response.text()}`)
    return response.json()
  }

  /** Until slice 7 of plan 12 there is no command that opens a shop. */
  async function openShop(shop) {
    await api.run(`WITH opened AS (INSERT INTO shop (address) VALUES ('${shop}') RETURNING id),
      bar AS (INSERT INTO bar (shop_id) SELECT id FROM opened)
      INSERT INTO stock_place (shop_id) SELECT id FROM opened`)
    const { sizes } = await ask(shop, 'PUT', 'sizes', { sizes: [{ name: 'S' }] })
    const texts = ['ar', 'fr', 'en'].map((language) => ({
      language,
      name: language === 'en' ? `Coat of ${shop}` : null,
      description: null,
    }))
    const { id, version, currencies } = await ask(shop, 'POST', 'products', { texts })
    const prices = currencies.map((currency) => ({ currency, amount: 11_000 }))
    const colour = {
      texts: texts.map(({ language, name }) => ({ language, name })),
      variants: [{ sizeId: sizes[0].id, code: 'COAT-S', prices }],
    }
    await ask(shop, 'PUT', `products/${id}`, { version, texts, colours: [colour] })
    return id
  }
  /** What the coat of each shop costs in dinars now, as the API says it. */
  const kept = () =>
    Promise.all(
      shops.map(async (shop) => {
        const { colours } = await ask(shop, 'GET', `products/${coats[shop]}`)
        return colours[0].variants[0].prices.find(({ currency }) => currency === 'TND').amount
      }),
    )

  const title = (page, name) => page.getByRole('heading', { level: 1, name }).waitFor()
  const price = (page) => page.getByRole('textbox', { name: 'Price (TND) S' })
  const allShops = (page) => page.getByRole('link', { name: 'All shops' })
  async function save(page) {
    await page.getByRole('button', { name: 'Save' }).first().click()
    await page.getByText('Saved.').waitFor()
  }
  /** From the list of shops to the coat of one of them. */
  async function openCoat(page, shop) {
    await page.getByRole('main').getByRole('link', { name: shop }).click()
    await title(page, 'Home')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Products' }).click()
    await page.getByRole('link', { name: `Coat of ${shop}` }).click()
    await price(page).waitFor()
  }
  /** Every page says which shop it shows, in its frame and on its tab, and no word of the other one stands there. */
  async function isPageOf(page, shop) {
    assert.equal(shopIn(page.url()), shop)
    assert.equal(await page.title(), `${shop} | ZIWI admin`)
    assert.equal(await page.locator('#menu bdi').innerText(), shop)
    const fields = await page.locator('input').evaluateAll((all) => all.map(({ value }) => value))
    assert.ok(![await page.locator('body').innerText(), ...fields].join(' ').includes(otherThan[shop]), page.url())
  }

  test('staff go into one shop, change a price, and find the other shop as it was, also with "back" and "forward"', async () => {
    const page = await staff.newPage()
    await page.goto(admin.origin)
    await title(page, 'Shops')
    await page.getByRole('main').getByRole('link').first().waitFor() // the title stands there before the list
    assert.deepEqual(await page.getByRole('main').getByRole('link').allInnerTexts(), ['ziwi', ...shops])

    await openCoat(page, 'bravo')
    await isPageOf(page, 'bravo')
    await price(page).fill('25')
    // What was typed and is not saved yet asks first. A new load asks in the words of the browser.
    const asked = page.waitForEvent('dialog')
    const pressed = allShops(page).click({ noWaitAfter: true })
    const dialog = await asked
    assert.equal(dialog.type(), 'beforeunload')
    await dialog.dismiss()
    await pressed
    assert.equal(await price(page).inputValue(), '25')
    await save(page)
    assert.deepEqual(await kept(), [11_000, 25_000])

    await allShops(page).click()
    await title(page, 'Shops')
    await openCoat(page, 'alpha')
    await isPageOf(page, 'alpha')
    assert.equal(await price(page).inputValue(), '11.000')

    // Three pages of alpha, the list, three pages of bravo, and the same way back.
    const way = ['alpha', 'alpha', '', 'bravo', 'bravo', 'bravo']
    const go = async (button, shop, product) => {
      await page[button]()
      if (!shop) return title(page, 'Shops')
      await page.waitForURL((address) => shopIn(address) === shop)
      if (product) await price(page).waitFor()
      else await page.getByRole('heading', { level: 1, name: /^(Home|Products)$/ }).waitFor()
      await isPageOf(page, shop)
    }
    for (const [at, shop] of way.entries()) await go('goBack', shop, at === 3)
    assert.equal(page.url(), `${admin.origin}/bravo`)
    for (const [at, shop] of ['bravo', 'bravo', '', 'alpha', 'alpha', 'alpha'].entries()) {
      await go('goForward', shop, at === 1 || at === 5)
    }
    assert.equal(await price(page).inputValue(), '11.000')
    assert.deepEqual(strayed, [])
  })

  test('a page that the browser kept whole comes back as the page of its own shop, and saves there', async () => {
    // Playwright switches this off, and then "back" loads each page anew, as in the test above. Staff have it.
    const page = await (await openStaff({ ignoreDefaultArgs: ['--disable-back-forward-cache'] })).newPage()
    await page.addInitScript(() => {
      globalThis.addEventListener('pageshow', ({ persisted }) => (globalThis.wasKept = persisted))
    })
    /** "Back" or "forward" to a page that was not loaded again. */
    const go = async (steps, address) => {
      await page.evaluate((by) => globalThis.history.go(by), steps)
      await page.waitForURL(admin.origin + address, { waitUntil: 'commit' }) // it is not loaded, so no `load` comes
      await page.waitForFunction(() => globalThis.wasKept)
    }
    const [before] = await kept()
    const coat = `/alpha/products/${coats.alpha}`
    await page.goto(admin.origin + coat)
    await price(page).waitFor()
    await allShops(page).click()
    await title(page, 'Shops')
    await openCoat(page, 'bravo')
    await price(page).fill('42')
    await save(page)

    await go(-4, coat)
    await isPageOf(page, 'alpha')
    assert.deepEqual(await kept(), [before, 42_000])
    await price(page).fill('41')
    await save(page)
    assert.deepEqual(await kept(), [41_000, 42_000])

    await go(4, `/bravo/products/${coats.bravo}`)
    await isPageOf(page, 'bravo')
    assert.equal(await price(page).inputValue(), '42.000')
    await price(page).fill('43')
    await save(page)
    assert.deepEqual(await kept(), [41_000, 43_000])
    assert.deepEqual(strayed, [])
  })

  test('two tabs with two shops save at the same time, each into its own', async () => {
    const tabs = await Promise.all(
      shops.map(async (shop) => {
        const page = await staff.newPage()
        // A page deep in the admin, opened by its address: the files of the build come from the root.
        await page.goto(`${admin.origin}/${shop}/products/${coats[shop]}`)
        await price(page).waitFor()
        return page
      }),
    )
    await tabs[0].bringToFront()
    await price(tabs[0]).fill('31')
    await price(tabs[1]).fill('32')
    await Promise.all(tabs.map(save))
    assert.deepEqual(await kept(), [31_000, 32_000])
    for (const [at, shop] of shops.entries()) {
      await isPageOf(tabs[at], shop)
      await tabs[at].reload()
      await price(tabs[at]).waitFor()
      assert.equal(await price(tabs[at]).inputValue(), `3${at + 1}.000`)
      await isPageOf(tabs[at], shop)
    }
    assert.deepEqual(strayed, [])
  })

  test('an address without a shop that is there says so, names none, and leads to the list', async () => {
    const page = await staff.newPage()
    for (const address of ['/nobody/orders', '/orders', '/ALPHA/orders', '/%E0%A4/orders', '//alpha/orders']) {
      await page.goto(admin.origin + address)
      await title(page, 'Page not found')
      const text = await page.locator('body').innerText()
      for (const shop of ['ziwi', ...shops]) assert.ok(!text.includes(shop), address)
      await allShops(page).click()
      await title(page, 'Shops')
      assert.equal(page.url(), `${admin.origin}/`)
    }
    assert.deepEqual(strayed, [])
  })
})
