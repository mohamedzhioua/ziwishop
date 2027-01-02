// What a buyer finds where they follow an order, in a real browser: how it stands, a field that is wrong, too many tries, no
// answer, a page that is left. The need itself is tested in acceptance/A1-follow-order.test.mjs, and what the API says in its own
// follow-order.test.ts. The buyers do not exist.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../api/test/support/running-api.mjs'
import { asRead, setCountry } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { BUYER, buyWithoutPage, fieldOf, numberOn, typeIn } from './checkout.mjs'
import { startShop } from './shop.mjs'

const word = randomBytes(4).toString('hex')
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
const { Checkout, FollowOrder, Ordered } = texts('en')
const FOLLOW = '**/api/shop/ziwi/orders/follow'
/** Well formed, and no order has it: a number has no 0. */
const NO_NUMBER = '0000-0000'
/** After an answer a click still counts as the second one of a double tap for half a second. */
const afterThat = () => sleep(700)

const api = await startApi()

describe('the page where a buyer follows an order', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  let somebody
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await setCountry(api, 'tn', { delivery: 8_000, freeFrom: 900_000 })
    await api.run('UPDATE country_rule SET return_days = 15; UPDATE stock SET pieces = 100')
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })
  beforeEach(async () => {
    await somebody?.close()
    somebody = await browser.newContext({ timezoneId: 'Africa/Tunis' })
    somebody.setDefaultTimeout(60_000) // the whole check may keep the computer busy
  })

  const buy = (more) => buyWithoutPage(browser, shop, { word, pieces: { M: 1 }, ...more })
  const open = async (place = 'tn/en', context = somebody) => {
    const page = await context.newPage()
    await page.goto(`${shop.origin}/ziwi/${place}/order`)
    return page
  }
  const button = (page, words = FollowOrder) => page.getByRole('main').getByRole('button', { name: words.show })
  const type = async (page, number, email = BUYER.email, language = 'en') => {
    const { Checkout, FollowOrder } = texts(language)
    await fieldOf(page, FollowOrder, 'number').fill(number)
    await fieldOf(page, Checkout, 'email').fill(email)
  }
  const typed = (page, language = 'en') => {
    const { Checkout, FollowOrder } = texts(language)
    return Promise.all([
      fieldOf(page, FollowOrder, 'number').inputValue(),
      fieldOf(page, Checkout, 'email').inputValue(),
    ])
  }
  const says = (page, sentence) => page.getByRole('main').getByText(sentence, { exact: true }).waitFor()
  const isShown = (page, number) => says(page, number)
  const said = async (page) => asRead(await page.getByRole('main').innerText())

  /** Staff do this to the order with this number. */
  async function staff(act, number, more = {}) {
    const found = await (await fetch(`${api.origin}/api/admin/ziwi/orders?number=${number}`)).json()
    const answer = await fetch(`${api.origin}/api/admin/ziwi/orders/${act}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orders: [found.orders[0].id], ...more }),
    })
    assert.deepEqual((await answer.json()).refused, [])
  }

  test('how it stands is said in words. A cancelled one says so without the reason, and nothing of a parcel or a return', async () => {
    await api.run('UPDATE country_rule SET return_fee = 5000')
    try {
      for (const language of ['ar', 'fr', 'en']) {
        const { DeliveryAndReturns, FollowOrder } = texts(language)
        const { number } = await buy()
        const page = await open(`tn/${language}`)
        const look = async () => {
          await page.reload()
          await button(page, FollowOrder).waitFor()
          await type(page, number, BUYER.email, language)
          await button(page, FollowOrder).click()
          await isShown(page, number)
          return said(page)
        }
        const STATES = ['to-confirm', 'to-send', 'paid', 'cancelled'].map((state) => asRead(FollowOrder[state]))
        const stateIn = (text) => STATES.filter((state) => text.includes(state))
        const [, , fee] = /^(.*)\{days,.*\}\}(.*)\{fee\}.*$/s.exec(DeliveryAndReturns.returnFee)
        const more = [FollowOrder.town, BUYER.town, DeliveryAndReturns.returns, fee].map(asRead)

        assert.deepEqual(stateIn(await look()), [STATES[0]])
        await staff('confirm', number)
        const confirmed = await look()
        assert.deepEqual(stateIn(confirmed), [STATES[1]])
        for (const part of more) assert.ok(confirmed.includes(part), `no "${part}" in ${confirmed}`)
        await staff('money-received', number)
        assert.deepEqual(stateIn(await look()), [STATES[2]])
        await staff('money-taken-back', number)
        await staff('cancel', number, { reason: 'buyer-asked' })
        const cancelled = await look()
        assert.deepEqual(stateIn(cancelled), [STATES[3]])
        for (const part of more) assert.ok(!cancelled.includes(part), `"${part}" is in ${cancelled}`)
        await page.close()
      }
    } finally {
      await api.run('UPDATE country_rule SET return_fee = 0')
    }
  })

  test('one that is paid before anybody called says that it is paid, and nothing of a call', async () => {
    const { number } = await buy()
    await staff('money-received', number)
    const page = await open()
    await type(page, number)
    await button(page).click()
    await isShown(page, number)
    const text = await said(page)
    assert.ok(text.includes(asRead(FollowOrder.paid)), text)
    assert.ok(!text.includes(asRead(FollowOrder['to-confirm'])), text)
  })

  test('an order of another language and another country keeps its names and its money, and a town turns nothing', async () => {
    const town = 'Exemple\u202egnp'
    const order = await buy({ language: 'ar', pieces: { M: 2, L: 1 }, typed: { town } })
    const page = await open('fr/fr')
    const words = texts('fr')
    await type(page, order.number, BUYER.email, 'fr')
    await button(page, words.FollowOrder).click()
    await isShown(page, order.number)
    const main = page.getByRole('main')
    const names = main.locator('li [lang=ar][dir=rtl]')
    assert.deepEqual(
      (await names.allInnerTexts()).map(asRead),
      order.lines.map(({ name, colour }) => asRead(`${name} – ${colour}`)),
    )
    // Dinars, as a page for France writes them: "DT" is only known in Tunisia.
    assert.deepEqual((await main.locator('dl dd').allInnerTexts()).map(asRead), [
      '546,000 TND',
      '8,000 TND',
      '554,000 TND',
    ])
    assert.ok((await main.locator('bdi').allTextContents()).includes(town))
  })

  test('what is missing or wrong is said at its field, the keyboard goes to the first one, and it is no try', async () => {
    const { number } = await buy()
    for (const language of ['ar', 'fr', 'en']) {
      const { Checkout, FollowOrder } = texts(language)
      const page = await open(`tn/${language}`)
      const fields = [fieldOf(page, FollowOrder, 'number'), fieldOf(page, Checkout, 'email')]
      const saidAt = async (field) =>
        (await field.getAttribute('aria-describedby')) === null
          ? null
          : field.evaluate((one) => {
              const [id] = one.getAttribute('aria-describedby').split(' ').slice(-1)
              return one.ownerDocument.getElementById(id).textContent
            })
      const now = async () => [
        await saidAt(fields[0]),
        await saidAt(fields[1]),
        await page.locator('input:focus').getAttribute('name'),
      ]
      await button(page, FollowOrder).click()
      await says(page, FollowOrder.missingNumber)
      assert.deepEqual(await now(), [FollowOrder.missingNumber, Checkout.missing.email, 'number'])

      // More than four such presses, so that a try that counts would show.
      for (const [email, sentence] of [
        ['', Checkout.missing.email],
        ['amal', Checkout.notValidEmail],
        ['', Checkout.missing.email],
        ['amal@', Checkout.notValidEmail],
        [`${'7'.repeat(250)}@example.com`, Checkout.tooLong.replace('{most}', '254')],
      ]) {
        await type(page, number, email, language)
        await afterThat()
        await button(page, FollowOrder).click()
        await says(page, sentence)
        assert.deepEqual(await now(), [FollowOrder.numberWhere, sentence, 'email'])
      }
      await fields[0].fill('7'.repeat(101))
      await fields[1].fill(BUYER.email)
      assert.equal(await saidAt(fields[1]), null)
      await afterThat()
      await button(page, FollowOrder).click()
      await says(page, Checkout.tooLong.replace('{most}', '100'))
      assert.equal((await now())[2], 'number')

      await fields[0].fill(number)
      await afterThat()
      await button(page, FollowOrder).click()
      await isShown(page, number)
      await page.close()
    }
  })

  test('after too many tries the page says until when, and the right pair has to wait too', async () => {
    const { number } = await buy()
    const page = await open()
    for (let count = 0; count < 5; count += 1) {
      await type(page, number, `nobody-${count}@example.com`)
      await afterThat()
      await button(page).click()
      await says(page, FollowOrder.wrongPair)
      // The sentence of the last try is gone while the next one is asked.
      await fieldOf(page, Checkout, 'email').focus()
    }
    await type(page, number)
    await afterThat()
    await button(page).click()
    await page.getByText(FollowOrder.tooManyTries.split('{time}')[0]).waitFor()
    assert.deepEqual(await typed(page), [number, BUYER.email])
    assert.ok(!(await said(page)).includes(BUYER.town))
    assert.equal(await page.locator('[role=status]:focus').count(), 1)

    // In the time of the buyer, and at that minute the next try counts.
    const until = '2026-01-05T13:32:10.000Z'
    for (const [language, time] of [
      ['ar', /2:33\sم/],
      ['fr', /14:33/],
      ['en', /2:33\sPM/i],
    ]) {
      const { FollowOrder } = texts(language)
      const page = await open(`tn/${language}`)
      await page.route(FOLLOW, (route) =>
        route.fulfill({ status: 429, json: { type: '/problems/too-many-tries', status: 429, until } }),
      )
      await type(page, NO_NUMBER, BUYER.email, language)
      await button(page, FollowOrder).click()
      const [before, behind] = FollowOrder.tooManyTries.split('{time}')
      const sentence = page.getByRole('main').getByText(before.trim())
      await sentence.waitFor()
      const text = await sentence.innerText()
      assert.match(text, time)
      assert.ok(text.endsWith(behind), text)
      await page.close()
    }
  })

  test('no answer, and an API that is away: each has its own sentence, and the next press works', async () => {
    const { number } = await buy()
    for (const language of ['ar', 'fr', 'en']) {
      const { FollowOrder } = texts(language)
      const page = await open(`tn/${language}`)
      await type(page, number, BUYER.email, language)
      const bad = { status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' }
      for (const [answer, sentence] of [
        [(route) => route.abort(), FollowOrder.noAnswer],
        [(route) => route.fulfill(bad), FollowOrder.away],
      ]) {
        await page.route(FOLLOW, answer, { times: 1 })
        await afterThat()
        await button(page, FollowOrder).click()
        await says(page, sentence)
        assert.deepEqual(await typed(page, language), [number, BUYER.email])
      }
      await page.close()
    }

    const page = await open()
    await type(page, number)
    await api.stop()
    try {
      await button(page).click()
      await says(page, FollowOrder.away)
      for (const secret of [number, BUYER.email]) assert.ok(!shop.log().includes(secret), shop.log())
    } finally {
      await api.start()
    }
    await afterThat()
    await button(page).click()
    await isShown(page, number)
  })

  test('a double tap asks once, one question comes after the other, and nothing can be typed meanwhile', async () => {
    const { number } = await buy()
    const page = await somebody.newPage()
    const order = []
    let answerBag
    await page.route('**/api/shop/ziwi/bag?*', async (route) => {
      await new Promise((go) => (answerBag = go))
      order.push('bag')
      await route.continue()
    })
    await page.route(FOLLOW, async (route) => {
      order.push('follow')
      await route.continue()
    })
    await page.goto(`${shop.origin}/ziwi/tn/en/order`)
    await type(page, number)
    await button(page).evaluate((button) => [1, 2].forEach(() => button.click()))
    await says(page, FollowOrder.asking)
    await fieldOf(page, FollowOrder, 'number').press('End')
    await page.keyboard.type('7')
    await page.keyboard.press('Enter')
    assert.deepEqual(await typed(page), [number, BUYER.email])
    await sleep(500)
    assert.deepEqual(order, [])
    answerBag()
    await isShown(page, number)
    await sleep(500)
    assert.deepEqual(order, ['bag', 'follow'])
  })

  test('whoever leaves the page takes the order along, and "another order" begins with empty fields', async () => {
    const { number } = await buy()
    const page = await open()
    const show = async () => {
      await type(page, number)
      await afterThat()
      await button(page).click()
      await isShown(page, number)
    }
    await show()
    await page.getByRole('main').getByRole('button', { name: FollowOrder.another }).press('Enter')
    await button(page).waitFor()
    assert.deepEqual(await typed(page), ['', ''])
    assert.equal(await page.locator('h1:focus').innerText(), FollowOrder.title)

    // The way at the foot of the page leads here too, and it does something.
    await show()
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: texts('en').Footer.followOrder })
      .click()
    await button(page).waitFor()
    assert.deepEqual(await typed(page), ['', ''])

    // A browser that keeps the page for "back" keeps it as it is after this. The browser of this test keeps none.
    const leave = () =>
      page.locator('html').evaluate(({ ownerDocument }) => {
        const view = ownerDocument.defaultView
        view.dispatchEvent(new view.Event('pagehide'))
        return ownerDocument.body.innerText
      })
    await show()
    assert.ok(!(await leave()).includes(number))
    assert.deepEqual(await typed(page), ['', ''])

    // What was only typed goes too, and an answer that comes later shows nothing.
    let answer
    await page.route(FOLLOW, async (route) => {
      await new Promise((go) => (answer = go))
      await route.continue()
    })
    await type(page, number)
    await afterThat()
    await button(page).click()
    await says(page, FollowOrder.asking)
    await leave()
    assert.deepEqual(await typed(page), ['', ''])
    const answered = page.waitForResponse(FOLLOW)
    answer()
    await answered
    await sleep(500)
    assert.ok(!(await said(page)).includes(number))
  })

  test('half an hour after the last key or answer the page is empty, also when the computer slept meanwhile', async () => {
    const { number } = await buy()
    const page = await somebody.newPage()
    await page.clock.install()
    await page.goto(`${shop.origin}/ziwi/tn/en/order`)
    await type(page, number, 'nobody')
    await page.clock.runFor('20:00')
    await fieldOf(page, Checkout, 'email').fill(BUYER.email)
    await page.clock.runFor('20:00')
    assert.deepEqual(await typed(page), [number, BUYER.email])
    await button(page).click()
    await isShown(page, number)
    await page.clock.runFor('20:00')
    assert.ok((await said(page)).includes(number))
    await page.clock.runFor('11:00')
    assert.deepEqual(await typed(page), ['', ''])
    assert.ok(!(await said(page)).includes(number))

    // Asleep no timer runs. The clock is right when the page is seen again.
    await type(page, number)
    const now = await page.locator('html').evaluate(({ ownerDocument }) => ownerDocument.defaultView.Date.now())
    await page.clock.setSystemTime(now + 31 * 60_000)
    assert.deepEqual(await typed(page), [number, BUYER.email])
    await page.locator('html').evaluate(({ ownerDocument }) => {
      ownerDocument.dispatchEvent(new ownerDocument.defaultView.Event('visibilitychange'))
    })
    assert.deepEqual(await typed(page), ['', ''])
  })

  test('from the page after a purchase a link leads there, and it holds nothing but the address of the page', async () => {
    const { variants } = (
      await (
        await fetch(`${api.origin}/api/shop/ziwi/products/merino-crew-neck-${word}-navy?country=tn&language=en`)
      ).json()
    ).colour
    await somebody.request.post(`${shop.origin}/api/shop/ziwi/bag/lines?country=tn&language=en`, {
      data: { code: variants.find(({ size }) => size === 'M').code, pieces: 1 },
    })
    const page = await somebody.newPage()
    await page.goto(`${shop.origin}/ziwi/tn/en/checkout`)
    await typeIn(page, Checkout)
    await page.getByRole('main').getByRole('button', { name: Checkout.order }).click()
    const number = await numberOn(page, Ordered)
    const [name] = /(?<=<link>).*(?=<\/link>)/.exec(Ordered.follow)
    const link = page.getByRole('main').getByRole('link', { name, exact: true })
    assert.equal(await link.getAttribute('href'), '/ziwi/tn/en/order')
    await link.click()
    await button(page).waitFor()
    assert.equal(page.url(), `${shop.origin}/ziwi/tn/en/order`)
    await type(page, number)
    await button(page).click()
    await isShown(page, number)
  })

  test('a phone fills in the e-mail address by itself, keeps no number, and may write its own digits', async () => {
    const { number } = await buy()
    const page = await open('tn/ar')
    const { Checkout, FollowOrder } = texts('ar')
    const how = async (field) => [
      await field.getAttribute('type'),
      await field.getAttribute('autocomplete'),
      await field.getAttribute('dir'),
    ]
    assert.deepEqual(await how(fieldOf(page, FollowOrder, 'number')), ['text', 'off', 'ltr'])
    assert.deepEqual(await how(fieldOf(page, Checkout, 'email')), ['email', 'email', 'ltr'])
    const inArabicDigits = number.replace(/\d/g, (digit) => String.fromCharCode(0x660 + Number(digit)))
    await type(page, inArabicDigits.toLowerCase(), BUYER.email, 'ar')
    await page.keyboard.press('Enter')
    await isShown(page, number)
  })

  test('nobody keeps the page, no search engine lists it, and without a script it says what does not work', async () => {
    const response = await fetch(`${shop.origin}/ziwi/tn/en/order`)
    assert.match(response.headers.get('cache-control'), /\bno-store\b/)
    assert.match(await response.text(), /<meta name="robots" content="noindex"\/>/)
    assert.ok(!(await (await fetch(`${shop.origin}/ziwi/tn/en/sitemap.xml`)).text()).includes('/order'))

    const plain = await browser.newContext({ javaScriptEnabled: false })
    const page = await plain.newPage()
    for (const language of ['ar', 'fr', 'en']) {
      const { FollowOrder } = texts(language)
      await page.goto(`${shop.origin}/ziwi/tn/${language}/order`)
      assert.equal(await page.locator('main noscript p').innerText(), FollowOrder.noScript)
      assert.equal(await page.getByText(FollowOrder.loading).isVisible(), false)
      assert.equal(await page.getByRole('main').locator('input, button').count(), 0)
    }
    await plain.close()
  })
})
