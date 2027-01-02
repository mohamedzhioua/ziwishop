// S9: a buyer puts a size into the bag from a list of products, without opening the product. The card shows what the API says
// of its sizes. The built API answers on a database of its own, and a real browser has the page of a phone.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { asRead, bagLink, cardOf, clicksAgain, linesOf, sizesOf } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { addCategory, addCollection, putInto, putIntoCollection } from '../catalogue.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))
const PIECES = 739_139
const PLACES = [
  { country: 'tn', language: 'ar', name: 'كنزة ميرينو بياقة مستديرة', large: '192,000 د.ت.', colour: 'كحلي' },
  { country: 'fr', language: 'fr', name: 'Pull col rond en mérinos', large: '64,00 €', colour: 'Bleu marine' },
  { country: 'gb', language: 'en', name: 'Merino crew-neck', large: '£54.00', colour: 'Navy' },
]

const api = await startApi()

describe('the size on a card', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await api.fill('second', word)
    const women = await addCategory(api, { en: `Women ${word}` })
    const winter = await addCollection(api, { en: `Winter ${word}` })
    for (const name of ['Merino', 'Kaftan']) {
      await putInto(api, women, name)
      await putIntoCollection(api, winter, name)
    }
    // The card shows navy: its S is sold out, and its L costs more than the card says. The S of sand is not on it.
    await api.run(`UPDATE stock SET pieces = CASE (SELECT upper(code) FROM variant WHERE id = variant_id)
      WHEN 'MERINO-NAVY-S-${word.toUpperCase()}' THEN 0 ELSE ${PIECES} END`)
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })

  test('each shows only what the API says', async () => {
    const plain = await browser.newContext({ javaScriptEnabled: false })
    plain.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    const page = await plain.newPage()
    for (const { country, language, name, large } of PLACES) {
      const { soldOut } = texts(language).Product
      const home = `/ziwi/${country}/${language}`
      await shop.renew(`${home}/new`)
      for (const [path, route] of [
        [`/categories/women-${word}`, `categories/women-${word}`],
        [`/collections/winter-${word}`, `collections/winter-${word}`],
        ['/new', 'new'],
      ]) {
        await page.goto(shop.origin + home + path)
        const asked = await fetch(`${api.origin}/api/shop/ziwi/${route}?country=${country}&language=${language}`)
        const { products } = await asked.json()
        assert.equal(products.length, 2)
        for (const { name: product, sizes } of products) {
          const wanted = sizes.map(({ size, soldOut: isGone }) => `${size}${isGone ? ` ${soldOut}` : ''}`)
          // Merino alone has a size with a price of its own.
          if (product.includes(name)) wanted[2] = `${wanted[2]} ${large}`
          const card = cardOf(page, product)
          assert.deepEqual(await sizesOf(card), wanted, `${home}${path}: ${product}`)
          // They stand beside the link and not in it.
          assert.equal(await card.getByRole('link').count(), 1)
          assert.equal(await card.getByRole('link').getByRole('list').count(), 0)
        }
        assert.ok(!(await page.content()).includes(String(PIECES)), 'how many pieces there are')
      }
    }
    await plain.close()
  })

  test('one tap on a phone puts the size into the bag, a double tap too, and a sold-out one cannot be tapped', async () => {
    for (const { country, language, name, colour } of PLACES) {
      const { AddToBag, Header, SizeOnCard } = texts(language)
      const buyer = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
      buyer.setDefaultTimeout(60_000)
      const page = await buyer.newPage()
      const changes = []
      page.on('request', (asked) => {
        if (asked.method() !== 'GET') changes.push(asked.url())
      })
      await page.goto(`${shop.origin}/ziwi/${country}/${language}/categories/women-${word}`)
      await bagLink(page, Header.bag, 0).waitFor()
      const card = cardOf(page, `${name} ${word}`)
      const size = (letter) => card.getByRole('button', { name: SizeOnCard.add.replace('{size}', letter) })

      await size('M').tap()
      await bagLink(page, Header.bag, 1).waitFor()
      await card.getByRole('link', { name: AddToBag.toBag }).waitFor()
      assert.equal(
        asRead(await card.getByRole('status').innerText()),
        asRead(`${AddToBag.added} ${name} ${word} – ${colour} – M ${AddToBag.toBag}`),
      )
      assert.equal(changes.length, 1)

      // A double tap that comes as two single ones, the second after the first is answered. L is the last size.
      await clicksAgain(page, `main li:has(> div > a[href*="merino-crew-neck-${word}"]) li:last-child button`)
      await size('L').tap()
      await bagLink(page, Header.bag, 2).waitFor()

      // The sold-out one is no button, and a tap on it does nothing.
      assert.equal(await size('S').count(), 0)
      const small = await card.getByRole('list').getByText('S', { exact: true }).boundingBox()
      await page.touchscreen.tap(small.x + small.width / 2, small.y + small.height / 2)
      // Long enough for one more to come, if a tap had sent it.
      await page.waitForTimeout(1_000)
      await bagLink(page, Header.bag, 2).waitFor()
      assert.equal(changes.length, 2)
      assert.match(page.url(), new RegExp(`/categories/women-${word}$`))

      await card.getByRole('link', { name: AddToBag.toBag }).tap()
      const lines = await linesOf(page)
      assert.equal(lines.length, 2)
      for (const line of lines) assert.ok(line.includes(`${name} ${word}`), line)
      await buyer.close()
    }
  })
})
