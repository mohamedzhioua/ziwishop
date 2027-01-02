// S19: "few left" stands at a size, only when it is true. The API says for which: some pieces are free, but fewer than the low
// level that staff set. The built API answers on a database of its own, and a real browser has the page of a narrow phone.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { asRead } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const PLACES = [
  { country: 'tn', language: 'ar', fewLeft: 'بقي القليل' },
  { country: 'fr', language: 'fr', fewLeft: 'Dernières pièces' },
  { country: 'gb', language: 'en', fewLeft: 'Few left' },
]
const MUTED = 'rgb(106, 97, 86)'

const api = await startApi()

describe('few left', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    // Navy: S is sold out, M has a few, L has as many as the low level. Sand: S has a few, and its level 0 means never.
    for (const [size, pieces, level] of [
      ['NAVY-S', 0, 7392],
      ['NAVY-M', 7391, 7392],
      ['NAVY-L', 7392, 7392],
      ['SAND-S', 1, 0],
      ['SAND-M', 1, 2],
      ['SAND-L', 2, 2],
    ]) {
      await api.run(`UPDATE stock SET pieces = ${pieces}, low_level = ${level}
        WHERE variant_id = (SELECT id FROM variant WHERE upper(code) = upper('MERINO-${size}-${word}'))`)
    }
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })

  /** What stands at each size and what a screen reader adds to its button, in the order of the page. */
  const signsOf = (page) =>
    page.getByRole('radio').evaluateAll((all) =>
      all.map((radio) => {
        const box = radio.closest('label')
        const sign = box.parentElement
        const described = radio.getAttribute('aria-describedby')
        return {
          seen: sign.innerText.replace(box.innerText, '').trim(),
          heard: described ? radio.ownerDocument.getElementById(described).textContent : '',
        }
      }),
    )

  test('each shows only what the API says', async () => {
    for (const { country, language, fewLeft } of PLACES) {
      const buyer = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
      buyer.setDefaultTimeout(60_000) // the whole check may keep the computer busy
      const page = await buyer.newPage()
      const home = `/ziwi/${country}/${language}`
      for (const colour of ['navy', 'sand']) {
        const address = `merino-crew-neck-${word}-${colour}`
        const asked = await fetch(
          `${api.origin}/api/shop/ziwi/products/${address}?country=${country}&language=${language}`,
        )
        const { variants } = (await asked.json()).colour
        assert.deepEqual(
          variants.map((variant) => variant.fewLeft),
          [false, true, false],
        )
        await page.goto(`${shop.origin}${home}/products/${address}`)
        const wanted = variants.map((variant) => (variant.fewLeft ? fewLeft : ''))
        const signs = await signsOf(page)
        assert.deepEqual(
          signs.map(({ seen }) => asRead(seen)),
          wanted,
          `${home} ${colour}`,
        )
        assert.deepEqual(
          signs.map(({ heard }) => asRead(heard)),
          wanted,
          `${home} ${colour}: for a screen reader`,
        )
        // Neither how many there are nor from which number on the shop says so.
        assert.doesNotMatch(await page.content(), /739[12]/, home)
      }
      await buyer.close()
    }
  })

  test('it stays at the size that is chosen, in the quiet colour of the second-level text, and nothing moves', async () => {
    for (const { country, language, fewLeft } of PLACES) {
      const buyer = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
      buyer.setDefaultTimeout(60_000)
      const page = await buyer.newPage()
      await page.goto(`${shop.origin}/ziwi/${country}/${language}/products/merino-crew-neck-${word}-navy`)
      const sign = page.getByText(fewLeft, { exact: true })
      const places = () =>
        page
          .getByRole('main')
          .locator('label, button, [role=radiogroup] p')
          .evaluateAll((all) =>
            all.map((element) => {
              const { x, y, width, height } = element.getBoundingClientRect()
              return [x, y + element.ownerDocument.defaultView.scrollY, width, height].map(Math.round)
            }),
          )
      // The script is there once the button can be pressed.
      await page.locator('main button:enabled').waitFor()
      const before = await places()

      await page.getByRole('radio').nth(1).locator('xpath=..').tap()
      await page.locator('main h1 + p', { hasNotText: /From|À partir de|ابتداءً/ }).waitFor()
      assert.equal(await page.getByRole('radio').nth(1).isChecked(), true)
      assert.equal(await sign.count(), 1)
      assert.equal(await sign.isVisible(), true)
      assert.deepEqual(await places(), before, `${language}: something moved`)
      const look = await sign.evaluate((element) => {
        const { color, animationName } = element.ownerDocument.defaultView.getComputedStyle(element)
        return { color, animationName, moving: element.getAnimations({ subtree: true }).length }
      })
      assert.deepEqual(look, { color: MUTED, animationName: 'none', moving: 0 })
      const scrollWidth = await page.locator('html').evaluate((element) => element.scrollWidth)
      assert.ok(scrollWidth <= 360, `${language}: the page is ${scrollWidth} pixels wide`)
      await buyer.close()
    }
  })

  test('a card in a list does not say it', async () => {
    for (const { country, language, fewLeft } of PLACES) {
      await shop.renew(`/ziwi/${country}/${language}/new`)
      const html = await (await fetch(`${shop.origin}/ziwi/${country}/${language}/new`)).text()
      assert.ok(html.includes(`merino-crew-neck-${word}-navy`), language)
      assert.ok(!html.includes(fewLeft), language)
    }
  })
})
