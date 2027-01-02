// The way of step 3, as people go it: a buyer orders on a phone in Arabic, gets the e-mail and follows the order. Staff confirm it in
// the built admin, and the buyer reads that. The built API and the built shop answer, on a database of its own. No answer of the
// API is written by hand here. The buyers do not exist, and the e-mail goes no further than the receiver of this test.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { mailReceiver, opened } from '../../api/test/support/mail-receiver.ts'
import { startApi } from '../../api/test/support/running-api.mjs'
import { startAdmin } from './admin.mjs'
import { asRead, bagLink, cardOf, costsOf, setCountry, sizesOf } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { addCategory, putInto } from './catalogue.mjs'
import { BUYER as SOMEBODY, costsAtCheckout, fieldOf, numberOn, typeIn } from './checkout.mjs'
import { freePort, startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const { AddToBag, Bag, Checkout, FollowOrder, Header, Ordered, Product, Refused, SizeOnCard } = JSON.parse(
  readFileSync(new URL('../messages/ar.json', import.meta.url), 'utf8'),
)
const BUYER = { ...SOMEBODY, name: 'أمل مثال', town: 'مدينة المثال' }
const name = `كنزة ميرينو بياقة مستديرة ${word}`
/** Two of 177 dinars and one of 192, with a delivery for 8. In the smallest coin: pieces, delivery, total. */
const COSTS = ['546000', '8000', '554000']
/** The digits of each amount. Every place writes it in its own way: `546,000 د.ت.` or `TND 546.000`. */
const digitsOf = (amounts) => amounts.map((amount) => amount.replaceAll(/\D/g, ''))

// The API names the shop in its e-mails and lets the admin ask, so it has to know the address of both.
const port = await freePort()
const admin = await startAdmin()
const receiver = await mailReceiver()
const api = await startApi({
  CORS_ORIGINS: admin.origin,
  SHOP_URL: `http://localhost:${port}`,
  MAIL_URL: receiver.url,
  MAIL_FROM: 'ZIWI <orders@shop.example>',
})
// Its test is skipped then, and an open door keeps the program running.
if (api === null) await receiver.close()

describe('step 3 in a real browser', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin }, () => port)
    await api.fill('first', word)
    await putInto(api, await addCategory(api, { en: `Women ${word}` }), 'Merino')
    await setCountry(api, 'tn', { delivery: 8_000, freeFrom: 900_000, returnDays: 15 })
    // Of navy five are there in M, and one in L.
    await api.run(`UPDATE stock SET pieces = CASE (SELECT upper(code) FROM variant WHERE id = variant_id)
      WHEN 'MERINO-NAVY-M-${word.toUpperCase()}' THEN 5 WHEN 'MERINO-NAVY-L-${word.toUpperCase()}' THEN 1 ELSE 10 END`)
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    admin.stop()
    await api.close()
    await receiver.close()
  })

  /** Somebody with a phone of their own opens the list of products in Arabic. */
  async function withPhone() {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    phone.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    const page = await phone.newPage()
    await page.goto(`${shop.origin}/ziwi/tn/ar/categories/women-${word}`)
    await bagLink(page, Header.bag, 0).waitFor()
    return { page, main: page.getByRole('main') }
  }
  const sizeOnCard = (page, size) =>
    cardOf(page, name).getByRole('button', { name: SizeOnCard.add.replace('{size}', size) })

  /** Staff at a computer. The admin asks the API at the address that its build wrote down: here it is that of this test. */
  async function atAdmin() {
    const staff = await browser.newContext({ locale: 'en', viewport: { width: 1440, height: 900 } })
    staff.setDefaultTimeout(60_000)
    await staff.route(
      ({ origin }) => origin !== admin.origin,
      (route) => {
        const { pathname, search } = new URL(route.request().url())
        return route.continue({ url: `${api.origin}${pathname}${search}` })
      },
    )
    const page = await staff.newPage()
    await page.goto(`${admin.origin}/ziwi`)
    return page
  }

  test('a buyer orders on a phone in Arabic, staff confirm it, the buyer reads that, and the last piece is gone for others', async () => {
    const { page, main } = await withPhone()
    const other = await withPhone()

    // The sizes come from the card. One more is taken in the bag.
    await sizeOnCard(page, 'M').tap()
    await bagLink(page, Header.bag, 1).waitFor()
    await sizeOnCard(page, 'L').tap()
    await bagLink(page, Header.bag, 2).waitFor()
    await cardOf(page, name).getByRole('link', { name: AddToBag.toBag }).first().tap()
    await main.getByRole('button', { name: Bag.more }).first().tap()
    await bagLink(page, Header.bag, 3).waitFor()
    assert.deepEqual(digitsOf((await costsOf(page)).map(([, cost]) => cost)), COSTS)

    await main.getByRole('link', { name: Bag.toCheckout }).tap()
    assert.deepEqual(digitsOf(await costsAtCheckout(page)), COSTS)
    await typeIn(page, Checkout, BUYER)
    await main.getByRole('button', { name: Checkout.order }).tap()
    const number = await numberOn(page, Ordered)
    assert.ok(asRead(await main.innerText()).includes('554,000 د.ت.'))

    // The e-mail is in Arabic too. Its link leads to where one follows an order.
    for (const end = Date.now() + 60_000; receiver.received.length === 0 && Date.now() < end;) await sleep(200)
    const [received] = receiver.received
    assert.deepEqual(received?.to, [BUYER.email])
    const { header, html, text } = opened(received)
    assert.ok(header('subject')[0].includes(number))
    const lines = text.split('\n').map(asRead)
    const atDelivery = lines.findIndex((line) => line.startsWith(`${Bag.delivery}: `))
    assert.deepEqual(digitsOf(lines.slice(atDelivery - 1, atDelivery + 2)), COSTS, text)
    const letter = await page.context().newPage()
    await letter.setContent(html)
    assert.deepEqual(await letter.locator('html').evaluate(({ lang, dir }) => [lang, dir]), ['ar', 'rtl'])
    await letter.getByRole('link').tap()
    await letter.waitForURL(`${shop.origin}/ziwi/tn/ar/order`)

    /** The buyer types number and e-mail address, and reads how the order stands. */
    const follow = async (state) => {
      const order = letter.getByRole('main')
      await fieldOf(letter, FollowOrder, 'number').fill(number)
      await fieldOf(letter, Checkout, 'email').fill(BUYER.email)
      await order.getByRole('button', { name: FollowOrder.show }).tap()
      await order.getByText(state, { exact: true }).waitFor()
      assert.deepEqual(digitsOf(await order.locator('dl dd').allInnerTexts()), COSTS)
    }
    await follow(FollowOrder['to-confirm'])

    // Staff find the order under "To confirm", call, and confirm it.
    const desk = await atAdmin()
    const menu = desk.getByRole('navigation', { name: 'Main' })
    const part = (title) => desk.getByRole('region', { name: title, exact: true })
    await menu.getByRole('link', { name: 'Orders' }).click()
    await desk.getByRole('link', { name: 'To confirm (1)' }).click()
    await desk.getByRole('row').filter({ hasText: BUYER.name }).getByRole('link', { name: number }).click()
    await desk.getByRole('heading', { level: 1, name: number }).waitFor()
    const customer = asRead(await part('Customer').innerText())
    for (const typed of Object.values(BUYER)) assert.ok(customer.includes(typed), `no "${typed}" in ${customer}`)
    assert.deepEqual(digitsOf(await part('What was bought').getByRole('definition').allInnerTexts()), COSTS)
    await part('Where it stands').getByRole('button', { name: 'Confirm', exact: true }).click()
    await part('History').getByText('Confirmed by phone').waitFor()
    await part('Where it stands').getByText('To send', { exact: true }).waitFor()

    // The buyer comes back to the page and reads it.
    await letter.reload()
    await follow(FollowOrder['to-send'])

    // What was bought is promised, once: three of five are free in M, and none in L.
    await menu.getByRole('link', { name: 'Products' }).click()
    await desk.getByRole('link', { name: `Merino crew-neck ${word}`, exact: true }).click()
    const stockOf = async (size) => {
      const line = part('Stock')
        .getByRole('row')
        .filter({ has: desk.getByRole('rowheader', { name: size, exact: true }) })
      return asRead(await line.first().getByRole('cell').first().innerText())
    }
    await part('Stock').waitFor()
    assert.deepEqual([await stockOf('M'), await stockOf('L')], ['5 Promised: 2', '1 Promised: 1'])
    assert.equal(receiver.received.length, 1)

    // Somebody else has had the list open since before that. They hear it at the tap, and whoever opens the list now reads it.
    await sizeOnCard(other.page, 'L').tap()
    await cardOf(other.page, name).getByText(Refused.soldOut).waitFor()
    await shop.renew(`/ziwi/tn/ar/categories/women-${word}`)
    await other.page.reload()
    await sizeOnCard(other.page, 'M').waitFor()
    assert.deepEqual((await sizesOf(cardOf(other.page, name))).at(-1), `L 192,000 د.ت. ${Product.soldOut}`)
    assert.equal(await sizeOnCard(other.page, 'L').count(), 0)
    await bagLink(other.page, Header.bag, 0).waitFor()
  })
})
