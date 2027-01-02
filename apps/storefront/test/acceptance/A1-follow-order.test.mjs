// A1: a buyer follows an order with their e-mail address and the order number, and without an account. In a real browser as wide
// as a phone, with the built API on a database of its own. The buyers do not exist.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { mailReceiver, opened } from '../../../api/test/support/mail-receiver.ts'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { asRead, setCountry } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { BUYER, buyWithoutPage, fieldOf } from '../checkout.mjs'
import { startShop } from '../shop.mjs'

const word = randomBytes(4).toString('hex')
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))
/** Well formed, and no order has it: a number has no 0. */
const NO_NUMBER = '0000-0000'

const receiver = await mailReceiver()
const api = await startApi({ MAIL_URL: receiver.url, MAIL_FROM: 'ZIWI <orders@shop.example>' })
// Its test is skipped then, and an open door keeps the program running.
if (api === null) await receiver.close()

describe('following an order', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await setCountry(api, 'tn', { delivery: 8_000, freeFrom: 900_000 })
    await api.run('UPDATE country_rule SET return_days = 15')
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
    await receiver.close()
  })

  test('e-mail and number show the order, and a wrong pair shows nothing about it', async () => {
    for (const { language, one, delivery, total } of [
      { language: 'ar', one: '177,000 د.ت.', delivery: '8,000 د.ت.', total: '185,000 د.ت.' },
      { language: 'fr', one: '177,000 DT', delivery: '8,000 DT', total: '185,000 DT' },
      { language: 'en', one: 'TND 177.000', delivery: 'TND 8.000', total: 'TND 185.000' },
    ]) {
      const { Checkout, DeliveryAndReturns, Footer, FollowOrder } = texts(language)
      const { number, lines } = await buyWithoutPage(browser, shop, { word, pieces: { M: 1 }, language })

      // Somebody at another computer comes from the foot of the home page.
      const somebody = await browser.newContext({ viewport: { width: 390, height: 844 } })
      somebody.setDefaultTimeout(60_000) // the whole check may keep the computer busy
      const page = await somebody.newPage()
      const main = page.getByRole('main')
      const asked = []
      page.on('request', (request) => asked.push(request))
      await page.goto(`${shop.origin}/ziwi/tn/${language}`)
      await page.getByRole('contentinfo').getByRole('link', { name: Footer.followOrder }).click()
      await page.waitForURL(new RegExp(`/ziwi/tn/${language}/order$`))
      const numberField = fieldOf(page, FollowOrder, 'number')
      const emailField = fieldOf(page, Checkout, 'email')
      const show = main.getByRole('button', { name: FollowOrder.show })

      // Whichever of the two is wrong, the same sentence names both, and nothing on the page is about the order.
      const pages = []
      for (const [typedNumber, typedEmail] of [
        [number, 'nobody@example.com'],
        [NO_NUMBER, BUYER.email],
      ]) {
        await numberField.fill(typedNumber)
        await emailField.fill(typedEmail)
        await sleep(700)
        await show.click()
        await main.getByText(FollowOrder.wrongPair).waitFor()
        assert.deepEqual([await numberField.inputValue(), await emailField.inputValue()], [typedNumber, typedEmail])
        const html = await main.evaluate((part) => part.outerHTML)
        for (const secret of [number, lines[0].name, BUYER.town, BUYER.name, total])
          assert.ok(!html.includes(secret), `"${secret}" is in ${html}`)
        pages.push(asRead(await main.innerText()))
      }
      assert.equal(pages[0], pages[1])

      // Both together show it.
      await numberField.fill(number)
      await sleep(700)
      await show.click()
      await main.getByText(number, { exact: true }).waitFor()
      assert.equal(await page.locator('h1:focus').innerText(), Checkout.yours)
      const said = asRead(await main.innerText())
      const day = new Intl.DateTimeFormat(`${language}-TN`, { dateStyle: 'long', numberingSystem: 'latn' })
      for (const part of [
        FollowOrder.orderedOn.replace('{day}', day.format(new Date())),
        FollowOrder['to-confirm'],
        lines[0].name,
        lines[0].colour,
        one,
        delivery,
        total,
        BUYER.town,
      ])
        assert.ok(said.includes(asRead(part)), `no "${part}" in ${said}`)
      // The rule for a return has the days and from when they count, as the checkout says it.
      const [, , rest] = /^(.*)\{days,.*\}\}(.*)$/s.exec(DeliveryAndReturns.returnFree)
      assert.ok(said.includes(asRead(rest)) && /\b15 /.test(said), said)
      // Of the address the town alone.
      for (const secret of Object.values(BUYER).filter((typed) => typed !== BUYER.town))
        assert.ok(!said.includes(secret), `"${secret}" is in ${said}`)

      // Neither of the two is left anywhere: not in an address, a title, the memory of the browser or a log.
      const left = await page.locator('html').evaluate(({ ownerDocument }) => {
        const { history, location, sessionStorage, localStorage } = ownerDocument.defaultView
        const kept = [JSON.stringify(history.state), JSON.stringify({ ...sessionStorage, ...localStorage })]
        return [location.href, ownerDocument.title, ownerDocument.cookie, ...kept].join('\n')
      })
      const addresses = asked.map((request) => request.url()).join('\n')
      const bodies = asked.filter((request) => request.postData()?.includes('example.com'))
      assert.deepEqual(
        [...new Set(bodies.map((request) => new URL(request.url()).pathname))],
        ['/api/shop/ziwi/orders/follow'],
      )
      for (const typed of [number, number.replace('-', ''), BUYER.email, encodeURIComponent(BUYER.email)])
        for (const [where, text] of Object.entries({ left, addresses, shop: shop.log(), api: api.said() }))
          assert.ok(!text.includes(typed), `"${typed}" is in ${where}: ${text}`)

      // Loaded again, the page asks for both again.
      await page.reload()
      await show.waitFor()
      assert.deepEqual([await numberField.inputValue(), await emailField.inputValue()], ['', ''])
      assert.ok(!asRead(await main.innerText()).includes(number))
      await somebody.close()
    }
  })

  test('the e-mail of the order leads there, and its link holds neither of the two', async () => {
    receiver.received.length = 0
    const { number } = await buyWithoutPage(browser, shop, { word, pieces: { L: 1 }, language: 'fr' })
    for (const end = Date.now() + 30_000; receiver.received.length === 0 && Date.now() < end;) await sleep(200)
    assert.equal(receiver.received.length, 1)
    const { html, text } = opened(receiver.received[0])
    const links = [...html.matchAll(/href="([^"]*)"/g)].map(([, link]) => link)
    // The API of this test does not know the port of this shop, so it names the usual one.
    assert.deepEqual(links, ['http://localhost:3000/ziwi/tn/fr/order'])
    assert.ok(text.includes(`: ${links[0]}\r\n`) || text.includes(`: ${links[0]}\n`), text)

    const { Checkout, FollowOrder } = texts('fr')
    const page = await browser.newPage()
    await page.goto(shop.origin + new URL(links[0]).pathname)
    await fieldOf(page, FollowOrder, 'number').fill(number)
    await fieldOf(page, Checkout, 'email').fill(BUYER.email)
    await page.keyboard.press('Enter')
    await page.getByRole('main').getByText(number, { exact: true }).waitFor()
    await page.close()
  })
})
