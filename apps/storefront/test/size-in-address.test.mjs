// An address can name a size, as the facts for search engines do: `?size=<code>`. What a click on a size does is in
// step-2.test.mjs, and that each such address opens with its size in S22-price-and-stock.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../api/test/support/running-api.mjs'
import { asRead } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const sweater = `/products/merino-crew-neck-${word}-navy`
const navy = `/ziwi/gb/en${sweater}`
// Its name is written in two scripts, and it is not sold in every country.
const kaftan = `/ziwi/fr/ar/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`
const homes = ['tn', 'fr', 'gb'].flatMap((country) =>
  ['ar', 'fr', 'en'].map((language) => `/ziwi/${country}/${language}`),
)
const codeOf = (size) => `MERINO-NAVY-${size}-${word}`.toUpperCase()

const api = await startApi()

describe('a size in the address', { skip: api === null && 'no database answers' }, () => {
  let browser
  let buyer
  let shop
  before(async () => {
    browser = await openBrowser()
    buyer = await browser.newContext()
    buyer.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await api.fill('second', word)
    await api.run('UPDATE stock SET pieces = 50')
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })

  const chosen = (page) =>
    page.getByRole('radio', { checked: true }).evaluateAll((all) => all.map(({ value }) => value))
  const priceOn = async (page) => asRead(await page.locator('main h1 + p').innerText())

  test('opens the one page that is kept for all sizes, and that names the address without a size as its own', async () => {
    for (const path of [...homes.map((home) => home + sweater), kaftan]) {
      await (await fetch(shop.origin + path)).text()
      for (const search of ['', `?size=${codeOf('M')}`, `?size=${codeOf('L')}`]) {
        const response = await fetch(shop.origin + path + search)
        const html = await response.text()
        assert.deepEqual([response.status, response.headers.get('x-nextjs-cache')], [200, 'HIT'], path + search)
        const own = [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map(([, address]) => address)
        assert.deepEqual(own, [shop.origin + path], path + search)
      }
    }
  })

  test('chooses nothing when no size of the page has this code', async () => {
    const page = await buyer.newPage()
    for (const search of [
      '?size=NONE',
      '?size=',
      `?size=${codeOf('M').replace('NAVY', 'SAND')}`,
      `?size="]${codeOf('M')}`,
    ]) {
      await page.goto(shop.origin + navy + search)
      await page.locator('main button:enabled').waitFor()
      assert.deepEqual([await chosen(page), await priceOn(page)], [[], 'From £49.00'], search)
    }
    await page.close()
  })

  test('gives way to what the buyer chooses, before the script is there and after it', async () => {
    const page = await buyer.newPage()
    let arrive
    const arrived = new Promise((resolve) => (arrive = resolve))
    await page.route('**/*.js*', async (route) => {
      await arrived
      await route.continue()
    })
    const size = (name) => page.getByRole('radiogroup').getByText(name, { exact: true })
    const address = `${shop.origin}${navy}?size=${codeOf('M')}`
    await page.goto(address, { waitUntil: 'commit' })
    await size('L').click()
    arrive()
    await page.locator('h1 + p', { hasText: '£54.00' }).waitFor()
    assert.deepEqual(await chosen(page), [codeOf('L')])

    await page.goto(address)
    await page.locator('main button:enabled', { hasText: 'Add to bag' }).waitFor()
    assert.deepEqual(await chosen(page), [codeOf('M')])
    await size('S').click()
    assert.deepEqual([await chosen(page), await priceOn(page)], [[codeOf('S')], '£49.00'])
    await page.close()
  })

  test('leaves the address when the buyer chooses another one, so neither "back" nor a reload brings it again', async () => {
    const page = await buyer.newPage()
    const size = (name) => page.getByRole('radiogroup').getByText(name, { exact: true })
    const button = (words) => page.locator('main button:enabled', { hasText: words })
    const search = () => new URL(page.url()).search
    const nothingIsChosen = async (when) => {
      await page.getByRole('radiogroup').waitFor()
      await page.locator('main button:enabled').waitFor()
      assert.deepEqual([await chosen(page), await priceOn(page), search()], [[], 'From £49.00', '?from=letter'], when)
    }
    let arrive
    const arrived = new Promise((resolve) => (arrive = resolve))
    const hold = async (route) => {
      await arrived
      await route.continue()
    }

    for (const early of [false, true]) {
      const when = early ? 'chosen before the script' : 'chosen after it'
      if (early) await page.route('**/*.js*', hold)
      await page.goto(`${shop.origin}${navy}?from=letter&size=${codeOf('M')}`, early ? { waitUntil: 'commit' } : {})
      if (!early) await button('Add to bag').waitFor()
      await size('L').click()
      if (early) arrive()
      await page.locator('h1 + p', { hasText: '£54.00' }).waitFor()
      assert.deepEqual(await chosen(page), [codeOf('L')], when)

      await page.getByRole('link', { name: /^Bag/ }).click()
      await page.waitForURL('**/ziwi/gb/en/bag')
      await page.goBack()
      await nothingIsChosen(`${when}, back`)
      await page.goForward()
      await page.waitForURL('**/ziwi/gb/en/bag')
      await page.getByRole('heading', { level: 1, name: 'Your bag' }).waitFor()
      await page.goBack()
      await nothingIsChosen(`${when}, back again`)

      await size('L').click()
      await button('Add to bag').waitFor()
      await page.reload()
      await nothingIsChosen(`${when}, a reload`)
    }
    await page.close()
  })
})
