// S22, last part: the facts of a product for search engines hold its price and "in stock", once one can buy (owner decision
// 0007). Which facts Google asks for stands in docs/architecture/storefront-design.md, part 3.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { priceForSearch } from '../../src/lib/price.ts'
import { asRead, bagLink, setCountry } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const navy = `/products/merino-crew-neck-${word}-navy`
const white = `/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`
const codeOf = (size) => `MERINO-NAVY-${size}-${word}`.toUpperCase()
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))
const IN_STOCK = 'https://schema.org/InStock'
const OUT_OF_STOCK = 'https://schema.org/OutOfStock'

const api = await startApi()

describe('price and "in stock" for search engines', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await api.fill('second', word)
    // S is sold out, and only few are left of M: it is in stock all the same.
    await api.run(`UPDATE stock SET low_level = 5, pieces = CASE (SELECT upper(code) FROM variant WHERE id = variant_id)
      WHEN '${codeOf('S')}' THEN 0 WHEN '${codeOf('M')}' THEN 2 ELSE 50 END`)
    await setCountry(api, 'tn', { delivery: 7_000, freeFrom: null })
    // The United Kingdom has its delivery, but no way to pay. France has neither.
    await setCountry(api, 'gb', { delivery: 495, freeFrom: null })
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })

  /** The sizes in the facts of a page, and what its buttons say of the same sizes. */
  async function read(path) {
    const response = await fetch(shop.origin + path)
    assert.equal(response.status, 200, path)
    const html = await response.text()
    const group = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])
    const buttons = [...html.matchAll(/<label.*?<\/label>/gs)].map(([label]) => ({
      code: label.match(/ value="([^"]*)"/)[1],
      isSoldOut: / disabled[=\s/>]/.test(label.match(/<input[^>]*>/)[0]),
      says: asRead(label.replaceAll(/<[^>]*>/g, ' ')),
    }))
    const besideName = asRead(html.match(/<\/h1><p[^>]*>(.*?)<\/p>/s)[1].replaceAll(/<[^>]*>/g, ' '))
    return { html, group, sizes: group.hasVariant.filter(({ sku }) => sku), buttons, besideName }
  }

  test('the facts hold the same price and "in stock" as the page, for a free size and a sold-out one', async () => {
    for (const { home, usual, large, same } of [
      { home: '/ziwi/tn/ar', usual: '177,000 د.ت.', large: '192,000 د.ت.', same: '267,000 د.ت.' },
      { home: '/ziwi/tn/fr', usual: '177,000 DT', large: '192,000 DT', same: '267,000 DT' },
      { home: '/ziwi/tn/en', usual: 'TND 177.000', large: 'TND 192.000', same: 'TND 267.000' },
    ]) {
      const { sizes, buttons } = await read(home + navy)
      assert.deepEqual(
        sizes.map(({ sku, offers }) => ({ sku: sku.toUpperCase(), ...offers, url: undefined })),
        [
          { sku: codeOf('S'), price: 177, availability: OUT_OF_STOCK },
          { sku: codeOf('M'), price: 177, availability: IN_STOCK },
          { sku: codeOf('L'), price: 192, availability: IN_STOCK },
        ].map((offer) => ({ ...offer, '@type': 'Offer', priceCurrency: 'TND', url: undefined })),
        home,
      )
      assert.deepEqual(
        buttons.map(({ code, isSoldOut }) => [code, isSoldOut ? OUT_OF_STOCK : IN_STOCK]),
        sizes.map(({ sku, offers }) => [sku, offers.availability]),
        home,
      )
      for (const [at, price] of [usual, usual, large].entries()) assert.ok(buttons[at].says.includes(price), home)

      // Where all sizes cost the same, their price stands beside the name alone.
      const kaftan = await read(home + white)
      assert.equal(kaftan.besideName, same)
      assert.ok(kaftan.sizes.length > 0)
      for (const { offers } of kaftan.sizes) assert.deepEqual([offers.price, offers.priceCurrency], [267, 'TND'])
    }
  })

  test('the address of each size opens the page with this size chosen, its price beside the name, and the button to the bag', async () => {
    for (const { language, usual, large } of [
      { language: 'ar', usual: '177,000 د.ت.', large: '192,000 د.ت.' },
      { language: 'fr', usual: '177,000 DT', large: '192,000 DT' },
      { language: 'en', usual: 'TND 177.000', large: 'TND 192.000' },
    ]) {
      const { AddToBag, Header } = texts(language)
      const { sizes } = await read(`/ziwi/tn/${language}${navy}`)
      const addresses = sizes.map(({ offers }) => offers.url)
      assert.equal(new Set(addresses).size, 3)
      for (const address of addresses)
        assert.ok(address.startsWith(`${shop.origin}/ziwi/tn/${language}${navy}?`), address)

      const buyer = await browser.newContext()
      buyer.setDefaultTimeout(60_000) // the whole check may keep the computer busy
      const page = await buyer.newPage()
      const chosen = () =>
        page.getByRole('radio', { checked: true }).evaluateAll((all) => all.map(({ value }) => value))
      for (const [at, price] of [
        [1, usual],
        [2, large],
      ]) {
        await page.goto(addresses[at])
        await page.locator('main h1 + p', { hasNotText: texts(language).Product.from.split('{')[0].trim() }).waitFor()
        assert.equal(asRead(await page.locator('main h1 + p').innerText()), price)
        assert.deepEqual(await chosen(), [sizes[at].sku])
        await page.getByRole('button', { name: AddToBag.add }).click()
        await bagLink(page, Header.bag, at).waitFor()
      }

      // The sold-out one opens too. It cannot be chosen, and says that it is sold out.
      await page.goto(addresses[0])
      await page.locator('main button:enabled', { hasText: AddToBag.chooseSize }).waitFor()
      assert.deepEqual(await chosen(), [])
      await buyer.close()
    }
  })

  test('where nobody can buy yet they hold neither, and no address for a size', async () => {
    for (const home of ['/ziwi/gb/ar', '/ziwi/gb/fr', '/ziwi/gb/en', '/ziwi/fr/ar', '/ziwi/fr/fr', '/ziwi/fr/en']) {
      const { group, sizes } = await read(home + navy)
      assert.equal(sizes.length, 3)
      for (const size of sizes) assert.deepEqual([size.offers, size.url], [undefined, undefined], home)
      assert.doesNotMatch(JSON.stringify(group), /price|availability|size=/i, home)
    }
  })
})

test('the amount for search engines is a number in whole dinars, euros or pounds, with a point before what is less than one', () => {
  for (const [amount, currency, expected] of [
    [177_000, 'TND', '177'],
    [192_500, 'TND', '192.5'],
    [59_055, 'TND', '59.055'],
    [1, 'TND', '0.001'],
    [2_147_483_647, 'TND', '2147483.647'],
    [5990, 'EUR', '59.9'],
    [1, 'EUR', '0.01'],
    [2_147_483_647, 'EUR', '21474836.47'],
    [4907, 'GBP', '49.07'],
    [5900, 'GBP', '59'],
  ]) {
    assert.equal(JSON.stringify(priceForSearch({ amount, currency })), expected, `${amount} ${currency}`)
  }
})
