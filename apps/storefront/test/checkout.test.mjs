// What can go wrong between the checkout and the number of an order, in a real browser: a press that comes twice, an answer that
// is lost, a price that changed, a piece that is gone, a time that is over. The need itself is tested in
// acceptance/B2-B4-buy-without-account.test.mjs. The buyers do not exist.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../api/test/support/running-api.mjs'
import { asRead, bagLink, setCountry } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { BUYER, costsAtCheckout, fieldOf, isTrue, numberOn, saidOf, typedIn, typeIn } from './checkout.mjs'
import { startShop } from './shop.mjs'

const word = randomBytes(4).toString('hex')
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
const { Bag, Checkout, Header, Ordered, Unavailable } = texts('en')
const ORDERS = '**/api/shop/ziwi/orders?*'
const OPENINGS = '**/api/shop/ziwi/bag/checkout?*'
const LAST = '**/api/shop/ziwi/orders/last?*'
/** After an answer a click still counts as the second one of a double tap for half a second. */
const afterThat = () => sleep(700)

const api = await startApi()

describe('the checkout, when something is in the way', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  let buyer
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await setCountry(api, 'tn', { delivery: 8_000, freeFrom: 900_000 })
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })
  beforeEach(async () => {
    await buyer?.close()
    buyer = await browser.newContext()
    buyer.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    const begin = () =>
      api.run(`TRUNCATE bag, "order", promised_pieces CASCADE; UPDATE stock SET promised = 0, pieces = 10;
        UPDATE variant SET for_sale = true; UPDATE country_rule SET delivery = 8000, return_days = 30, return_fee = 0`)
    // A job of the API can hold these tables in another order. Then PostgreSQL ends one of the two, and it may be this one.
    await begin().catch((error) => {
      if (error.code !== '40P01') throw error
      return begin()
    })
  })

  const open = async (address = '/checkout', language = 'en') => {
    const page = await buyer.newPage()
    await page.goto(`${shop.origin}/ziwi/tn/${language}${address}`)
    return page
  }
  const idOf = (size) => `(SELECT id FROM variant WHERE upper(code) = '${`MERINO-NAVY-${size}-${word}`.toUpperCase()}')`
  const setStock = (size, pieces) => api.run(`UPDATE stock SET pieces = ${pieces} WHERE variant_id = ${idOf(size)}`)
  const codeOf = async (size) => {
    const response = await fetch(
      `${api.origin}/api/shop/ziwi/products/merino-crew-neck-${word}-navy?country=tn&language=en`,
    )
    return (await response.json()).colour.variants.find((one) => one.size === size).code
  }
  /** So many pieces go into the bag of this buyer, without a page. */
  const fill = async (pieces) => {
    for (const [size, count] of Object.entries(pieces)) {
      const answer = await buyer.request.post(`${shop.origin}/api/shop/ziwi/bag/lines?country=tn&language=en`, {
        data: { code: await codeOf(size), pieces: count },
      })
      assert.equal(answer.status(), 200, await answer.text())
    }
  }
  const takeOut = async (size) =>
    buyer.request.put(`${shop.origin}/api/shop/ziwi/bag/lines?country=tn&language=en`, {
      data: { code: await codeOf(size), pieces: 0 },
    })
  /** As if so many minutes had gone by since the checkout was opened, and the job had freed what ran out. */
  const minutesGoBy = (minutes) =>
    api.run(`UPDATE bag SET checkout_ends = checkout_ends - interval '${minutes} minutes';
      UPDATE stock SET promised = 0; DELETE FROM promised_pieces`)
  const order = (page, words = Checkout) => page.getByRole('main').getByRole('button', { name: words.order })
  /** A checkout with everything typed. */
  const ready = async (address, language) => {
    const page = await open(address, language)
    await typeIn(page, texts(language ?? 'en').Checkout)
    return page
  }
  const says = (page, sentence) => page.getByRole('main').getByText(sentence, { exact: true }).waitFor()
  const orders = (count) => isTrue(api, `SELECT count(*) = ${count} FROM "order"`)
  /** The order is made, and its answer never comes. */
  const loseTheAnswer = async (page) => {
    await page.route(
      ORDERS,
      async (route) => {
        await route.fetch()
        await route.abort()
      },
      { times: 1 },
    )
    await order(page).click()
    await says(page, Checkout.unsure)
    await orders(1)
  }
  /** What the tab keeps of the checkout. */
  const keptIn = (page) =>
    page.locator('html').evaluate(({ ownerDocument }) => ({ ...ownerDocument.defaultView.sessionStorage }))

  test('a double tap makes one order, and Enter in a field makes none', async () => {
    await fill({ M: 1 })
    const page = await ready()
    let sent = 0
    await page.route(ORDERS, async (route) => {
      sent += 1
      await sleep(500)
      await route.continue()
    })
    await fieldOf(page, Checkout, 'town').press('Enter')
    await sleep(500)
    assert.equal(sent, 0)
    // Both at once: a moment later the button has moved, and a slow second tap would miss it.
    await order(page).evaluate((button) => [1, 2].forEach(() => button.click()))
    await numberOn(page, Ordered)
    await sleep(500)
    assert.equal(sent, 1)
    await orders(1)
  })

  test('without an answer the button sends the same key again, and there is one order', async () => {
    await fill({ M: 1 })
    const page = await ready()
    const keys = []
    await page.route(
      ORDERS,
      async (route) => {
        keys.push(route.request().postDataJSON().key)
        await route.fetch()
        await route.abort()
      },
      { times: 1 },
    )
    await order(page).click()
    await says(page, Checkout.unsure)
    assert.deepEqual(await typedIn(page, Checkout), BUYER)
    await orders(1)
    await page.route(ORDERS, async (route) => {
      keys.push(route.request().postDataJSON().key)
      await route.continue()
    })
    await afterThat()
    await order(page).click()
    const number = await numberOn(page, Ordered)
    assert.equal(keys[0], keys[1])
    await isTrue(api, `SELECT count(*) = 1 AND min(number) = '${number}' FROM "order"`)
  })

  test('whoever loads the page again instead reads the number in the empty bag', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await page.route(ORDERS, async (route) => {
      await route.fetch()
      await route.abort()
    })
    await order(page).click()
    await says(page, Checkout.unsure)
    await page.reload()
    await page.waitForURL(/\/bag$/)
    const last = page.getByRole('main').getByText(Bag.lastOrder.split(' {number}')[0])
    await last.waitFor()
    const [number] = (await last.innerText()).match(/[0-9A-Z]{4}-[0-9A-Z]{4}/)
    const kept = await page
      .locator('html')
      .evaluate(({ ownerDocument }) => ownerDocument.defaultView.sessionStorage.length)
    assert.equal(kept, 0)
    await isTrue(api, `SELECT count(*) = 1 AND min(number) = '${number}' FROM "order"`)
  })

  test('without an answer about the last order the empty bag says so, and not that there is none', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await loseTheAnswer(page)
    await page.route(LAST, (route) => route.abort())
    await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
    await says(page, Bag.lastOrderUnknown)
    await page.unroute(LAST)
    await page.getByRole('main').getByRole('button', { name: Unavailable.tryAgain }).press('Enter')
    await page.getByRole('main').getByText(Bag.lastOrder.split(' {number}')[0]).waitFor()
    assert.equal(await page.getByText(Bag.lastOrderUnknown).count(), 0)
    assert.equal(await page.locator('h1:focus').innerText(), Bag.title)
    // Nothing is in doubt any more, and what was typed has served.
    assert.deepEqual(await keptIn(page), {})
  })

  test('after a press without an answer a bag that is full again names the order too', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await loseTheAnswer(page)
    await fill({ L: 1 })
    await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
    const inDoubt = page.getByRole('main').getByText(Bag.lastOrderInDoubt.split(' {number}')[0])
    await inDoubt.waitFor()
    const [number] = (await inDoubt.innerText()).match(/[0-9A-Z]{4}-[0-9A-Z]{4}/)
    await isTrue(api, `SELECT number = '${number}' FROM "order"`)

    // What the API says of this bag says nothing of the one before, also when a press on this one had no answer either.
    await page.getByRole('main').getByRole('link', { name: Bag.toCheckout }).click()
    await order(page).waitFor()
    await typeIn(page, Checkout)
    await page.route(ORDERS, (route) => route.abort(), { times: 1 })
    await order(page).click()
    await says(page, Checkout.unsure)
    await api.run('UPDATE country_rule SET delivery = 9000')
    await afterThat()
    await order(page).click()
    await says(page, Checkout.changed)
    await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
    await inDoubt.waitFor()

    // The next order has its answer, so nothing is in doubt any more.
    await page.getByRole('main').getByRole('link', { name: Bag.toCheckout }).click()
    await order(page).click()
    await numberOn(page, Ordered)
    await fill({ L: 1 })
    const asked = []
    page.on('request', (request) => request.url().includes('/orders/last') && asked.push(request.url()))
    await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
    await page.getByRole('main').getByRole('link', { name: Bag.toCheckout }).waitFor()
    await sleep(500)
    assert.deepEqual(asked, [])
    assert.equal(await inDoubt.count(), 0)
  })

  test('a refusal that comes only while the bag is still there ends the doubt: the press before made no order', async () => {
    // An order of the same day. Its number must not be taken for one of the press that is lost.
    await fill({ M: 1 })
    const page = await ready()
    await order(page).click()
    await numberOn(page, Ordered)
    await fill({ M: 1 })
    const asked = []
    page.on('request', (request) => request.url().includes('/orders/last') && asked.push(request.url()))
    const noDelivery = { status: 409, json: { type: '/problems/no-checkout', status: 409, why: ['no-delivery'] } }
    for (const [refuse, sentence] of [
      [() => api.run('UPDATE country_rule SET delivery = 9000'), Checkout.changed],
      [() => page.route(ORDERS, (route) => route.fulfill(noDelivery), { times: 1 }), Bag['no-delivery']],
      [() => minutesGoBy(20).then(() => setStock('M', 0)), Checkout['sold-out']],
    ]) {
      await page.goto(`${shop.origin}/ziwi/tn/en/checkout`)
      await order(page).waitFor()
      await typeIn(page, Checkout)
      await page.route(ORDERS, (route) => route.abort(), { times: 1 })
      await order(page).click()
      await says(page, Checkout.unsure)
      await refuse()
      await afterThat()
      await order(page).click()
      await says(page, sentence)
      await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
      await page.getByRole('main').getByText(Bag.costs, { exact: true }).waitFor()
      await sleep(500)
      assert.deepEqual(asked, [], sentence)
      assert.equal(await page.getByText(Bag.lastOrderInDoubt.split(' {number}')[0]).count(), 0, sentence)
    }
    await orders(1)
  })

  test('while an order is on its way nothing can be put right that would not count', async () => {
    await fill({ M: 1 })
    const page = await ready()
    let answer
    const isHeld = new Promise((held) => {
      void page.route(ORDERS, async (route) => {
        held()
        await new Promise((go) => (answer = go))
        await route.fulfill({ status: 503, json: { type: '/problems/being-saved', status: 503 } })
      })
    })
    await order(page).click()
    await isHeld
    await fieldOf(page, Checkout, 'town').press('End')
    await page.keyboard.type(' Nord')
    assert.deepEqual(await typedIn(page, Checkout), BUYER)
    answer()
    await says(page, Checkout.beingSaved)
    await fieldOf(page, Checkout, 'town').press('End')
    await page.keyboard.type(' Nord')
    assert.equal(await fieldOf(page, Checkout, 'town').inputValue(), `${BUYER.town} Nord`)
  })

  test('after the purchase the delivery of that order stands beside its total', async () => {
    await fill({ M: 1 })
    const [first, second] = [await ready(), await ready()]
    await api.run('UPDATE country_rule SET delivery = 9000')
    await order(second).click()
    await says(second, Checkout.changed)
    await afterThat()
    await order(second).click()
    await numberOn(second, Ordered)
    // The checkout of this one still shows the delivery of before.
    await order(first).click()
    await numberOn(first, Ordered)
    for (const page of [first, second]) {
      const costs = page.getByRole('main').locator('dl > div')
      assert.deepEqual(
        (await costs.allInnerTexts()).map((text) =>
          asRead(text)
            .split(/\s*\n\s*/)
            .join(' '),
        ),
        ['Delivery TND 9.000', 'Total TND 186.000'],
      )
    }
  })

  test('a purchase waits longer than the other questions', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await page.route(ORDERS, async (route) => {
      await sleep(12_000)
      await route.continue()
    })
    await order(page).click()
    await says(page, Checkout.ordering)
    await numberOn(page, Ordered)
  })

  test('two tabs make one order, and one with another address hears that the first one counts', async () => {
    await fill({ M: 1 })
    const [first, second, third] = [await ready(), await ready(), await ready()]
    await fieldOf(third, Checkout, 'town').fill('Autreville')
    await Promise.all([order(first).click(), order(second).click()])
    const number = await numberOn(first, Ordered)
    assert.equal(await numberOn(second, Ordered), number)
    await order(third).click()
    assert.equal(await numberOn(third, Ordered), number)
    await says(third, Ordered.alreadyAbout)
    await isTrue(api, `SELECT count(*) = 1 AND min(town) = '${BUYER.town}' FROM order_address`)
  })

  test('what has changed is shown, and nothing is bought until the button is pressed again', async () => {
    await fill({ M: 1 })
    const page = await ready()
    const costs = () => costsAtCheckout(page)
    assert.deepEqual(await costs(), ['TND 177.000', 'TND 8.000', 'TND 185.000'])
    await api.run('UPDATE country_rule SET delivery = 9000, return_fee = 5000')
    // A finger that gives two single clicks: the second one comes when the first is answered.
    await page.locator('html').evaluate(({ ownerDocument }) => {
      const view = ownerDocument.defaultView
      const button = [...ownerDocument.querySelectorAll('main button')].at(-1)
      const watcher = new view.MutationObserver(() => {
        if (button.hasAttribute('aria-disabled')) return
        watcher.disconnect()
        view.setTimeout(() => button.dispatchEvent(new view.MouseEvent('click', { bubbles: true, detail: 1 })), 100)
      })
      button.addEventListener('click', () => watcher.observe(button, { attributes: true }), { once: true })
    })
    await order(page).click()
    await says(page, Checkout.changed)
    assert.deepEqual(await costs(), ['TND 177.000', 'TND 9.000', 'TND 186.000'])
    await says(page, Checkout.changedDelivery)
    await says(page, Checkout.changedReturns)
    assert.equal(await page.getByText(Checkout.changedPieces).count(), 0)
    assert.ok(asRead(await page.getByRole('main').innerText()).includes('It costs you TND 5.000.'))
    // A key that is still pressed meets no button.
    assert.equal(await page.locator('button:focus').count(), 0)
    assert.equal(await page.locator('[role=status]:focus').count(), 1)
    await sleep(1_000)
    await orders(0)
    assert.deepEqual(await typedIn(page, Checkout), BUYER)

    // The same for a bag that another tab has changed.
    await fill({ L: 1 })
    await order(page).click()
    await says(page, Checkout.changedPieces)
    assert.deepEqual(await costs(), ['TND 369.000', 'TND 9.000', 'TND 378.000'])
    await orders(0)
    await afterThat()
    await order(page).click()
    await numberOn(page, Ordered)
    await isTrue(api, `SELECT delivery = 9000 AND return_fee = 5000 FROM "order"`)
  })

  test('when another tab has emptied the bag, nothing is ordered', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await takeOut('M')
    await order(page).click()
    await says(page, Checkout.empty)
    await orders(0)
  })

  test('a piece that is gone is named, and what was typed is still there after a look at the bag', async () => {
    await fill({ M: 1, L: 2 })
    const page = await ready()
    await minutesGoBy(20)
    await setStock('L', 1)
    await order(page).click()
    await says(page, Checkout['not-enough'])
    await says(page, Checkout.inTheWay)
    const main = page.getByRole('main')
    await main.getByRole('status').getByText(`Merino crew-neck ${word} – Navy – L`).waitFor()
    assert.equal(await main.getByRole('status').getByText('– M').count(), 0)
    await orders(0)
    assert.deepEqual(await typedIn(page, Checkout), BUYER)

    // The bag leads to no checkout as long as something is in the way.
    await main.getByRole('link', { name: Checkout.toBag }).click()
    await main.getByText(Bag.inTheWay).waitFor()
    assert.equal(await main.getByRole('link', { name: Bag.toCheckout }).count(), 0)
    await main.getByRole('button', { name: Bag.fewer }).last().click()
    await main.getByRole('link', { name: Bag.toCheckout }).click()
    await order(page).waitFor()
    assert.deepEqual(await typedIn(page, Checkout), BUYER)
    await afterThat()
    await order(page).click()
    await numberOn(page, Ordered)
  })

  test('a piece that is gone before the checkout opens is named there', async () => {
    await fill({ M: 1, L: 1 })
    await setStock('M', 0)
    await api.run(`UPDATE variant SET for_sale = false WHERE id = ${idOf('L')}`)
    const page = await open()
    await says(page, Checkout['sold-out'])
    await says(page, Checkout['not-sold'])
    assert.equal(await order(page).count(), 0)
    assert.equal(await page.getByRole('button', { name: Unavailable.tryAgain }).count(), 0)
  })

  test('when the time is over while somebody types, they can order all the same', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await says(page, /^We are holding your pieces for you until .*\d:\d\d/)
    // Nobody writes "2:25 PM" in French.
    await says(await open('/checkout', 'fr'), /^Vos articles vous sont réservés jusqu’à \d\d:\d\d\./)
    await minutesGoBy(15.5)
    await order(page).click()
    await numberOn(page, Ordered)
  })

  test('while others have their turn the page says until when, and then it goes on with what was typed', async () => {
    await fill({ M: 1 })
    const page = await buyer.newPage()
    // A phone whose clock is an hour late.
    await page.clock.install({ time: Date.now() - 60 * 60_000 })
    await page.goto(`${shop.origin}/ziwi/tn/en/checkout`)
    await typeIn(page, Checkout)
    // Of the two minutes for the others 54 seconds are over a whole one: time enough for a slow computer.
    await minutesGoBy(15.1)
    await page.reload()
    const over = page.getByRole('main').getByText(Checkout.over.split(' {minutes')[0])
    await over.waitFor()
    assert.match(await over.innerText(), / in about 2 minutes\. /)
    // The same when a price changed in this time.
    const again = page.getByRole('button', { name: Unavailable.tryAgain })
    await minutesGoBy(1)
    await again.click()
    await page.getByRole('main').getByText(' in about a minute. ').waitFor()
    await minutesGoBy(1)
    await again.click()
    await order(page).waitFor()
    assert.deepEqual(await typedIn(page, Checkout), BUYER)
    await minutesGoBy(15.5)
    await api.run('UPDATE country_rule SET delivery = 9000')
    await order(page).click()
    await over.waitFor()
    await orders(0)
    await minutesGoBy(2)
    await afterThat()
    await order(page).click()
    await says(page, Checkout.changedDelivery)
    await afterThat()
    await order(page).click()
    await numberOn(page, Ordered)
  })

  test('a purchase while the size is being saved says so, and works a moment later', async () => {
    await fill({ M: 1 })
    const page = await ready()
    const held = api
      .run(`BEGIN; SELECT 1 FROM variant WHERE id = ${idOf('M')} FOR UPDATE; SELECT pg_sleep(60)`)
      .catch(() => 'let go')
    await sleep(1_000)
    await order(page).click()
    await says(page, Checkout.beingSaved)
    await api.run(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
      WHERE datname = current_database() AND pid <> pg_backend_pid() AND query LIKE '%pg_sleep(60)%'`)
    assert.equal(await held, 'let go')
    await orders(0)
    await afterThat()
    await order(page).click()
    await numberOn(page, Ordered)
  })

  test('too much is said at its field with the number that the API takes, and just enough is taken', async () => {
    await fill({ M: 1 })
    const page = await open()
    const most = { email: 254, phone: 30, name: 100, addressLine1: 100, addressLine2: 100, town: 100 }
    const long = (more) =>
      Object.fromEntries(
        Object.entries(most).map(([name, count]) => {
          const end = name === 'email' ? '@example.com' : ''
          return [name, '7'.repeat(count + more - end.length) + end]
        }),
      )
    await typeIn(page, Checkout, long(1))
    await order(page).click()
    await page.getByText(Checkout.tooLong.replace('{most}', '254')).waitFor()
    for (const [name, count] of Object.entries(most))
      assert.equal((await saidOf(page, Checkout, name)).at(-1), Checkout.tooLong.replace('{most}', count), name)
    // It is not said any more once somebody types there.
    await fieldOf(page, Checkout, 'name').press('End')
    await fieldOf(page, Checkout, 'name').press('Backspace')
    assert.deepEqual(await saidOf(page, Checkout, 'name'), [])
    await typeIn(page, Checkout, long(0))
    await afterThat()
    await order(page).click()
    await numberOn(page, Ordered)
  })

  test('each refusal is a sentence in the language of the buyer', async () => {
    const type = (name) => `/problems/${name}`
    const refused = (...fields) => ({ type: type('refused'), status: 409, fields })
    const wrong = (...fields) => ({ type: type('wrong-value'), status: 400, fields })
    for (const language of ['ar', 'fr', 'en']) {
      const { Bag, Checkout, Ordered } = texts(language)
      await fill({ M: 1 })
      const page = await ready('/checkout', language)
      for (const [problem, ...sentences] of [
        [refused({ field: '/key', code: 'unknown' }), Checkout.lost],
        [{ type: 'about:blank', status: 500 }, Checkout.unsure],
        ['<html>Bad gateway</html>', Checkout.unsure],
        [{ type: type('being-saved'), status: 503 }, Checkout.beingSaved],
        // One of the two without an answer may have made an order, and "being saved" says nothing of them.
        [refused({ field: '/key', code: 'unknown' }), Checkout.lostInDoubt],
        [refused({ field: '/wayToPay', code: 'unknown' }), Bag.noCheckout, Bag['no-way-to-pay']],
        [{ type: type('no-checkout'), status: 409, why: ['no-delivery'] }, Bag.noCheckout, Bag['no-delivery']],
        [wrong({ field: '/town', code: 'not-valid' }), Checkout.notValid],
        [wrong({ field: '/phone', code: 'too-long' }), Checkout.tooLong.replace('{most}', '30')],
        [refused({ field: '/lines/0/pieces', code: 'not-enough' }), Checkout.failed],
        [refused({ field: '/seen', code: 'changed' }), Checkout.changed],
        [{ type: type('already-ordered'), status: 409, number: 'K7MP-3XQ9' }, Ordered.already, Ordered.alreadyAbout],
      ]) {
        const body = typeof problem === 'string' ? problem : JSON.stringify(problem)
        const answer = { status: problem.status ?? 502, contentType: 'application/problem+json', body }
        await page.route(ORDERS, (route) => route.fulfill(answer), { times: 1 })
        await afterThat()
        await order(page, Checkout).click()
        for (const sentence of sentences) await says(page, sentence)
      }
      assert.equal(await numberOn(page, Ordered), 'K7MP-3XQ9')
    }
  })

  test('what was typed outlives a reload and another language, but not its tab, half an hour and the order', async () => {
    await fill({ M: 1 })
    const page = await ready()
    await page.reload()
    await order(page).waitFor()
    assert.deepEqual(await typedIn(page, Checkout), BUYER)
    const inFrench = texts('fr').Checkout
    await page.getByRole('contentinfo').getByRole('link', { name: 'Tunisie · Français' }).click()
    await order(page, inFrench).waitFor()
    assert.deepEqual(await typedIn(page, inFrench), BUYER)

    const empty = Object.fromEntries(Object.keys(BUYER).map((name) => [name, '']))
    assert.deepEqual(await typedIn(await anotherTab(), Checkout), empty)

    const clock = (minutes) =>
      page.locator('html').evaluate(({ ownerDocument }, minutes) => {
        const { sessionStorage } = ownerDocument.defaultView
        const { typed, at } = JSON.parse(sessionStorage.getItem('checkout-ziwi-tn'))
        sessionStorage.setItem('checkout-ziwi-tn', JSON.stringify({ typed, at: at - minutes * 60_000 }))
      }, minutes)
    await clock(29)
    await page.reload()
    await order(page, inFrench).waitFor()
    assert.deepEqual(await typedIn(page, inFrench), BUYER)
    await clock(2)
    await page.reload()
    await order(page, inFrench).waitFor()
    assert.deepEqual(await typedIn(page, inFrench), empty)
    assert.deepEqual(await keptIn(page), {})

    // Another tab of the same browser.
    async function anotherTab() {
      const tab = await open()
      await order(tab).waitFor()
      return tab
    }
  })

  test('half an hour after the last key nothing of it is left, whether the page stands open, sleeps or is another one', async () => {
    await fill({ M: 1 })
    const empty = Object.fromEntries(Object.keys(BUYER).map((name) => [name, '']))
    const page = await buyer.newPage()
    await page.clock.install()
    await page.goto(`${shop.origin}/ziwi/tn/en/checkout`)
    await typeIn(page, Checkout)
    await page.clock.runFor('20:00')
    await fieldOf(page, Checkout, 'town').press('End')
    await page.keyboard.type('s')
    await page.clock.runFor('20:00')
    assert.deepEqual(await typedIn(page, Checkout), { ...BUYER, town: `${BUYER.town}s` })
    await page.clock.runFor('11:00')
    assert.deepEqual(await typedIn(page, Checkout), empty)
    assert.deepEqual(await keptIn(page), {})

    // Asleep no timer runs. The clock is right when the page is seen again.
    await typeIn(page, Checkout)
    assert.notDeepEqual(await keptIn(page), {})
    const later = await page.locator('html').evaluate(({ ownerDocument }) => ownerDocument.defaultView.Date.now())
    await page.clock.setSystemTime(later + 31 * 60_000)
    assert.deepEqual(await typedIn(page, Checkout), BUYER)
    await page.locator('html').evaluate(({ ownerDocument }) => {
      ownerDocument.dispatchEvent(new ownerDocument.defaultView.Event('visibilitychange'))
    })
    assert.deepEqual(await typedIn(page, Checkout), empty)
    assert.deepEqual(await keptIn(page), {})

    await typeIn(page, Checkout)
    await page.getByRole('banner').getByRole('link', { name: 'ZIWI' }).click()
    await page.waitForURL(/\/ziwi\/tn\/en$/)
    assert.notDeepEqual(await keptIn(page), {})
    await page.clock.runFor('31:00')
    assert.deepEqual(await keptIn(page), {})
  })

  test('a phone fills in every field by itself, and only what the country needs is asked for', async () => {
    await fill({ M: 1 })
    const page = await open()
    const how = async (name) => {
      const field = fieldOf(page, Checkout, name)
      return [await field.getAttribute('type'), await field.getAttribute('autocomplete')]
    }
    assert.deepEqual(await how('email'), ['email', 'email'])
    assert.deepEqual(await how('phone'), ['tel', 'tel'])
    assert.deepEqual(await how('name'), ['text', 'name'])
    assert.deepEqual(await how('addressLine1'), ['text', 'address-line1'])
    assert.deepEqual(await how('addressLine2'), ['text', 'address-line2'])
    assert.deepEqual(await how('town'), ['text', 'address-level2'])
    assert.equal(await fieldOf(page, Checkout, 'postcode').count(), 0)

    // As it will be in the other two countries. No country with a postcode has a checkout yet, so the answer is changed here.
    await page.route(OPENINGS, async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: { ...(await response.json()), addressNeeds: ['postcode'] } })
    })
    await page.reload()
    assert.deepEqual(await how('postcode'), ['text', 'postal-code'])
    assert.equal(await fieldOf(page, Checkout, 'phone').count(), 0)
    let sent
    await page.route(ORDERS, async (route) => {
      sent = route.request().postDataJSON()
      await route.fulfill({
        status: 400,
        json: { type: '/problems/wrong-value', status: 400, fields: [{ field: '/postcode', code: 'missing' }] },
      })
    })
    await order(page).click()
    await says(page, Checkout.missing.postcode)
    assert.deepEqual([sent.phone, sent.postcode], [null, ''])
  })

  test('another tab that keeps this one waiting is no reason for doubt: nothing was sent', async () => {
    await fill({ M: 1 })
    const stuck = await open('/bag')
    await stuck.locator('html').evaluate(({ ownerDocument }) => {
      void ownerDocument.defaultView.navigator.locks.request('bag-ziwi', () => new Promise(() => {}))
    })
    const page = await ready()
    await order(page).click()
    await says(page, Checkout.failed)
    await orders(0)
    await stuck.close()
    await afterThat()
    await order(page).click()
    await numberOn(page, Ordered)
    await bagLink(page, Header.bag, 0).waitFor()
  })

  test('without the API the page says so, and "Try again" opens the checkout once it is back', async () => {
    await fill({ M: 1 })
    const page = await buyer.newPage()
    await page.route(OPENINGS, (route) => route.abort())
    await page.goto(`${shop.origin}/ziwi/tn/en/checkout`)
    await says(page, Checkout.notOpen)
    await page.unroute(OPENINGS)
    let answer
    await page.route(OPENINGS, async (route) => {
      await new Promise((go) => (answer = go))
      await route.continue()
    })
    await page.getByRole('button', { name: Unavailable.tryAgain }).press('Enter')
    await says(page, Unavailable.trying)
    answer()
    await order(page).waitFor()
    assert.equal(await page.locator('h1:focus').innerText(), Checkout.title)
  })

  test('without a script the page says what does not work', async () => {
    const plain = await browser.newContext({ javaScriptEnabled: false })
    const page = await plain.newPage()
    for (const language of ['ar', 'fr', 'en']) {
      const { Checkout } = texts(language)
      await page.goto(`${shop.origin}/ziwi/tn/${language}/checkout`)
      assert.equal(await page.locator('main noscript p').innerText(), Checkout.noScript)
      assert.equal(await page.getByText(Checkout.loading).isVisible(), false)
      assert.equal(await page.getByRole('main').getByRole('button').count(), 0)
    }
    await plain.close()
  })
})
