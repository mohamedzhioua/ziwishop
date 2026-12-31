// What can go wrong between a tap on a card and the bag, in a real browser: a size that is gone by now, an answer that is
// lost, two cards at once. The need itself is tested in acceptance/S9-size-on-card.test.mjs.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../api/test/support/running-api.mjs'
import { asRead, bagLink, cardOf, sizesOf } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { addCategory, addProducts, putInto } from './catalogue.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
const LINES = '**/api/shop/bag/lines?*'
const LOOKS = '**/api/shop/bag?*'
const NAMES = {
  ar: `كنزة ميرينو بياقة مستديرة ${word}`,
  fr: `Pull col rond en mérinos ${word}`,
  en: `Merino crew-neck ${word}`,
}

const api = await startApi()

describe('the size on a card, when something is in the way', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  let buyer
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    // Below it, so that a card stands in the row after that of Merino: one that moves would push it down.
    await addProducts(api, `Garment-${word}`, 6)
    // `addProducts` writes no stock.
    await api.run(`INSERT INTO stock (variant_id, place_id) SELECT variant.id, stock_place.id FROM variant, stock_place
      ON CONFLICT DO NOTHING`)
    const women = await addCategory(api, { en: `Women ${word}` })
    for (const name of ['Merino', 'Garment']) await putInto(api, women, name)
    await api.run(`UPDATE product SET first_shown_at = now() - interval '1 day' WHERE id NOT IN
      (SELECT product_id FROM product_text WHERE name LIKE 'Merino%')`)
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })
  beforeEach(async () => {
    await buyer?.close()
    buyer = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    buyer.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    await setStock('%', 10)
  })

  const setStock = (codes, pieces) =>
    api.run(`UPDATE stock SET pieces = ${pieces} WHERE variant_id IN
      (SELECT id FROM variant WHERE upper(code) LIKE upper('${codes}'))`)
  async function open(language = 'en') {
    const page = await buyer.newPage()
    await page.goto(`${shop.origin}/tn/${language}/categories/women-${word}`)
    const { AddToBag, Header, SizeOnCard } = texts(language)
    const card = cardOf(page, NAMES[language])
    const bagHas = (count) => bagLink(page, Header.bag, count).waitFor()
    await bagHas(0)
    return {
      page,
      card,
      bagHas,
      size: (letter, on = card) => on.getByRole('button', { name: SizeOnCard.add.replace('{size}', letter) }),
      saysAdded: (on = card) => on.getByRole('link', { name: AddToBag.toBag }).waitFor(),
    }
  }

  test('what the API refuses is said at the card, in the language of the buyer', async () => {
    for (const language of ['ar', 'fr', 'en']) {
      await setStock('%', 10)
      await buyer.clearCookies()
      const { AddToBag, Refused } = texts(language)
      const { card, size, bagHas, saysAdded } = await open(language)
      const status = card.getByRole('status')
      // Kept before the last piece went: the card still offers it.
      await setStock(`MERINO-NAVY-M-${word}`, 0)
      await size('M').tap()
      const refused = `${AddToBag.ofSize.replace('{size}', 'M')} ${Refused.soldOut}`
      await card.getByText(Refused.soldOut).waitFor()
      assert.equal(asRead(await status.innerText()), asRead(refused))
      await bagHas(0)

      // Another size of the same card goes in, and nothing is left of what was said before.
      await size('S').tap()
      await saysAdded()
      await bagHas(1)
      assert.ok(!asRead(await status.innerText()).includes(Refused.soldOut))
    }
  })

  test('without an answer the card says so, and another try does not add the piece twice', async () => {
    const { page, card, size, bagHas, saysAdded } = await open()
    const { Refused } = texts('en')
    await page.route(LINES, async (route) => {
      await route.fetch()
      await route.abort()
    })
    await page.route(LOOKS, (route) => route.abort())
    await size('S').tap()
    await card.getByText(Refused.unsure).waitFor()
    await page.unrouteAll()
    await sleep(700)
    await size('S').tap()
    await saysAdded()
    await bagHas(1)
  })

  test('nothing on the page moves when something is said, and a buyer can read all of it', async () => {
    for (const language of ['ar', 'fr', 'en']) {
      await buyer.clearCookies()
      const { page, card, size, saysAdded } = await open(language)
      await page.locator('html').evaluate(({ ownerDocument }) => ownerDocument.fonts.ready)
      const places = () =>
        page.locator('main li, main li button, main li a:has(h2), footer').evaluateAll((all) =>
          all.map((one) => {
            const { x, y, width, height } = one.getBoundingClientRect()
            return [x, y, width, height]
          }),
        )
      const before = await places()
      const fits = async () => {
        const [said, picture] = [
          await card.getByRole('status').locator('> *').first().boundingBox(),
          await card.getByRole('img').boundingBox(),
        ]
        assert.ok(said.height > 0, 'nothing is seen')
        assert.ok(said.y >= picture.y, `${language}: it is higher than the picture`)
        assert.ok(said.y + said.height <= picture.y + picture.height + 1, `${language}: it covers the name`)
      }
      await size('S').tap()
      await saysAdded()
      await fits()
      assert.deepEqual((await places()).slice(0, before.length), before)

      // The longest sentence of all.
      await page.route(LINES, (route) => {
        const json = { type: '/problems/validation', status: 400, fields: [{ field: '', code: 'too-large' }] }
        return route.fulfill({ status: 400, contentType: 'application/problem+json', json })
      })
      await sleep(700)
      await size('S').tap()
      await card.getByText(texts(language).Refused.tooMany.replace('{most}', '30')).waitFor()
      await fits()
      assert.deepEqual((await places()).slice(0, before.length), before)
    }
  })

  test('two cards at once: each says its own, and both pieces are in one bag', async () => {
    const { page, card, size, bagHas, saysAdded } = await open()
    const other = cardOf(page, `Garment-${word} 1`)
    await page.route(LINES, async (route) => {
      await sleep(300)
      await route.continue()
    })
    await size('S').tap()
    await size(`Garment-${word}`, other).tap()
    await saysAdded()
    await saysAdded(other)
    await bagHas(2)
    assert.ok(asRead(await card.getByRole('status').innerText()).includes('Merino'))
    assert.ok(asRead(await other.getByRole('status').innerText()).includes('Garment'))
  })

  test('the keyboard goes from the card to its sizes, stays where it pressed, and goes on to the bag', async () => {
    const { page, card, size, bagHas, saysAdded } = await open()
    await card.getByRole('link').focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await saysAdded()
    await bagHas(1)
    const focused = async (locator) =>
      assert.ok(await locator.evaluate((one) => one === one.ownerDocument.activeElement), String(locator))
    await focused(size('M'))
    await page.keyboard.press('Tab')
    await focused(size('L'))
    await page.keyboard.press('Tab')
    await focused(card.getByRole('link', { name: texts('en').AddToBag.toBag }))
  })

  test('without a script the sizes can be read, and nothing looks as if it could be pressed', async () => {
    await setStock(`MERINO-NAVY-S-${word}`, 0)
    await shop.renew(`/tn/en/categories/women-${word}`)
    const plain = await browser.newContext({ javaScriptEnabled: false })
    const page = await plain.newPage()
    await page.goto(`${shop.origin}/tn/en/categories/women-${word}`)
    const { Product } = texts('en')
    assert.deepEqual(await sizesOf(cardOf(page, NAMES.en)), [`S ${Product.soldOut}`, 'M', 'L TND 192.000'])
    assert.equal(await page.getByRole('main').getByRole('button').count(), 0)
    await plain.close()
  })
})
