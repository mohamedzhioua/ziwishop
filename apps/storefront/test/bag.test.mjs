// What can go wrong between a press and the bag, in a real browser: two presses at once, an answer that is lost, a refusal,
// and pieces that cannot be bought any more. The need itself is tested in acceptance/B1-B8-bag.test.mjs.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../api/test/support/running-api.mjs'
import { addToBag, asRead, bagLink, costsOf, linesOf, setCountry } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const product = (colour) => `/products/merino-crew-neck-${word}-${colour}`
const code = (variant) => `MERINO-${variant}-${word}`.toUpperCase()
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
const { AddToBag, Bag, Header, Refused, Unavailable } = texts('en')
const LINES = '**/api/shop/bag/lines?*'
const LOOKS = '**/api/shop/bag?*'

const api = await startApi()

describe('the bag, when something is in the way', { skip: api === null && 'no database answers' }, () => {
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
    await api.run(`UPDATE stock SET pieces = 10; UPDATE variant SET for_sale = true`)
  })

  const open = async (address, language = 'en') => {
    const page = await buyer.newPage()
    await page.goto(`${shop.origin}/tn/${language}${address}`)
    return page
  }
  const bagHas = (page, count) => bagLink(page, Header.bag, count).waitFor()
  const add = (page) => page.getByRole('button', { name: AddToBag.add })
  const setStock = (variant, pieces) =>
    api.run(`UPDATE stock SET pieces = ${pieces} WHERE variant_id =
      (SELECT id FROM variant WHERE upper(code) = '${code(variant)}')`)
  const setForSale = (variant, isForSale) =>
    api.run(`UPDATE variant SET for_sale = ${isForSale} WHERE upper(code) = '${code(variant)}'`)
  /** Two clicks at one place, the second when the first one is answered already: `click()` makes the second one too early. */
  const doubleClick = async (page, button, answered) => {
    await button.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await button.boundingBox()
    await page.mouse.move(x + width / 2, y + height / 2)
    for (const clickCount of [1, 2]) {
      await page.mouse.down({ clickCount })
      await page.mouse.up({ clickCount })
      await answered()
    }
  }
  /** Holds a size, as a file with products does, until the function that this gives is called. */
  const hold = async (variant) => {
    const id = `(SELECT id FROM variant WHERE upper(code) = '${code(variant)}')`
    const held = api
      .run(`BEGIN; SELECT 1 FROM variant WHERE id = ${id} FOR UPDATE; SELECT pg_sleep(60)`)
      .catch(() => 'let go')
    const sent = JSON.stringify({ code: await codeOf(variant), pieces: 1 })
    for (let status = 200; status !== 503;) {
      const headers = { 'content-type': 'application/json' }
      const lines = `${api.origin}/api/shop/bag/lines?country=tn&language=en`
      status = (await fetch(lines, { method: 'POST', headers, body: sent })).status
    }
    return async () => {
      await api.run(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE datname = current_database() AND pid <> pg_backend_pid() AND query LIKE '%pg_sleep(60)%'`)
      assert.equal(await held, 'let go')
    }
  }
  /** So many pieces go into the bag of this buyer, without a page. */
  const fill = async (pieces, language = 'en') => {
    for (const [variant, count] of Object.entries(pieces)) {
      const answer = await buyer.request.post(`${shop.origin}/api/shop/bag/lines?country=tn&language=${language}`, {
        data: { code: await codeOf(variant), pieces: count },
      })
      assert.equal(answer.status(), 200, await answer.text())
    }
  }
  /** As the shop writes it. */
  const codeOf = async (variant) => {
    const [colour, size] = variant.toLowerCase().split('-')
    const address = `merino-crew-neck-${word}-${colour}`
    const response = await fetch(`${api.origin}/api/shop/products/${address}?country=tn&language=en`)
    return (await response.json()).colour.variants.find((one) => one.size.toLowerCase() === size).code
  }

  test('two first pieces at once go into one bag: from two tabs, and from two presses on one page', async () => {
    let running = 0
    let most = 0
    // Each change is slow, so that a second one would start beside it.
    await buyer.route(LINES, async (route) => {
      running += 1
      most = Math.max(most, running)
      await sleep(300)
      const answer = await route.fetch()
      running -= 1
      await route.fulfill({ response: answer })
    })
    const [navy, sand] = [await open(product('navy')), await open(product('sand'))]
    await bagHas(navy, 0)
    await bagHas(sand, 0)
    await Promise.all([addToBag(navy, 'M', AddToBag), addToBag(sand, 'S', AddToBag)])
    // The first one still waits when this one is pressed.
    await addToBag(navy, 'L', AddToBag)
    await bagHas(navy, 3)
    assert.equal(most, 1)
    assert.equal((await linesOf(await open('/bag'))).length, 3)
  })

  test('a double click puts one piece in, and two single ones two', async () => {
    const page = await open(product('navy'))
    await addToBag(page, 'M', AddToBag)
    await bagHas(page, 1)
    await sleep(700)
    await doubleClick(page, add(page), () => bagHas(page, 2))
    // Long enough for a third piece to come, if the second click had sent one.
    await sleep(700)
    await bagHas(page, 2)
    await add(page).click()
    await bagHas(page, 3)
  })

  test('after an answer that is lost the bag is looked at, and no piece goes in twice', async () => {
    const page = await open(product('navy'))
    const main = page.getByRole('main')
    await addToBag(page, 'M', AddToBag)
    await bagHas(page, 1)

    // It went in, and an error came back.
    await page.route(LINES, async (route) => {
      await route.fetch()
      await route.fulfill({ status: 500, json: { type: 'about:blank', status: 500 } })
    })
    await add(page).click()
    await bagHas(page, 2)
    await main.getByText(AddToBag.added).waitFor()
    await page.unroute(LINES)

    // It did not go in.
    await page.route(LINES, (route) => route.abort())
    await sleep(700)
    await add(page).click()
    await main.getByText(Refused.failed).waitFor()
    await bagHas(page, 2)
    await page.unroute(LINES)

    // It went in, and neither that nor the look at the bag was answered.
    await page.route(LINES, async (route) => {
      await route.fetch()
      await route.abort()
    })
    await page.route(LOOKS, (route) => route.abort())
    await sleep(700)
    await add(page).click()
    await main.getByText(Refused.unsure).waitFor()
    // Nobody knows how many there are, so no number stands there.
    assert.equal(asRead(await page.getByRole('banner').getByRole('link').last().innerText()), Header.bag)
    await page.unroute(LINES)
    await sleep(700)
    await add(page).click()
    await main.getByText(Refused.unsure).waitFor()
    await page.unroute(LOOKS)
    await sleep(700)
    await add(page).click()
    await bagHas(page, 3)
    await main.getByText(AddToBag.added).waitFor()
  })

  test('each refusal is a sentence in the language of the buyer', async () => {
    for (const language of ['ar', 'fr', 'en']) {
      const { AddToBag, Refused } = texts(language)
      await buyer.clearCookies()
      await api.run('UPDATE stock SET pieces = 10; UPDATE variant SET for_sale = true')
      const navy = await open(product('navy'), language)
      const sand = await open(product('sand'), language)
      const presses = async (page, size, sentence) => {
        await addToBag(page, size, AddToBag)
        await page.getByRole('main').getByText(sentence, { exact: true }).waitFor()
      }

      // Somebody else was faster since this page was made.
      await setStock('NAVY-S', 0)
      await presses(navy, 'S', Refused.soldOut)
      await setStock('NAVY-S', 1)
      await fill({ 'NAVY-S': 1 })
      await navy.reload()
      await presses(navy, 'S', Refused.noMore)
      await setForSale('NAVY-S', false)
      await presses(navy, 'S', Refused.gone)

      await fill({ 'SAND-S': 10 })
      await presses(sand, 'S', Refused.tooManyOfOne.replace('{most}', '10'))
      await fill({ 'SAND-M': 10, 'SAND-L': 9 })
      await presses(navy, 'M', Refused.tooMany.replace('{most}', '30'))

      const letGo = await hold('NAVY-L')
      await buyer.clearCookies()
      await presses(navy, 'L', Refused.beingSaved)
      await letGo()
    }
  })

  test('what cannot be bought any more is named and not counted, and a buyer can clean up with the keyboard', async () => {
    await fill({ 'NAVY-S': 1, 'NAVY-M': 3, 'NAVY-L': 2, 'SAND-S': 1 })
    await setForSale('NAVY-S', false)
    await setStock('NAVY-M', 2)
    await setStock('NAVY-L', 0)
    const page = await open('/bag')
    const main = page.getByRole('main')
    const [gone, fewer, soldOut, good] = await linesOf(page)
    assert.ok(gone.includes(Bag['not-sold']), gone)
    assert.ok(fewer.includes(Bag['not-enough']), fewer)
    assert.ok(soldOut.includes(Bag['sold-out']), soldOut)
    for (const sentence of [Bag['not-sold'], Bag['not-enough'], Bag['sold-out']]) assert.ok(!good.includes(sentence))
    await bagHas(page, 1)
    const costs = async () => (await costsOf(page)).map(([, cost]) => cost)
    assert.deepEqual(await costs(), ['TND 177.000', 'TND 8.000', 'TND 185.000'])

    // Only what can be bought has a number to change, and one can always take fewer.
    assert.equal(await main.getByRole('button', { name: Bag.more }).count(), 2)
    await main.getByRole('button', { name: Bag.fewer }).first().press('Enter')
    await bagHas(page, 3)
    assert.equal(await main.getByText(Bag['not-enough']).count(), 0)
    assert.deepEqual(await costs(), ['TND 531.000', 'TND 8.000', 'TND 539.000'])
    // The keyboard stays on the button.
    assert.equal(await main.locator('button:focus').getAttribute('aria-label'), Bag.fewer)
    await main.getByRole('button', { name: Bag.more }).first().press('Enter')
    await main.getByText(Refused.noMore).waitFor()

    // The keyboard goes on to the piece that follows, and after the last one to the title.
    await main.getByRole('button', { name: Bag.takeOut }).first().press('Enter')
    await main.locator('h2:focus').waitFor()
    assert.equal((await linesOf(page)).length, 3)
    assert.equal(asRead(await main.locator('li:has(h2:focus)').innerText()), (await linesOf(page))[0])
    for (const left of [2, 1]) {
      await main.getByRole('button', { name: Bag.takeOut }).first().press('Enter')
      await main.getByRole('listitem').nth(left).waitFor({ state: 'detached' })
    }
    await main.getByRole('button', { name: Bag.takeOut }).press('Enter')
    await main.getByText(Bag.empty).waitFor()
    assert.equal(await main.locator('h1:focus').innerText(), Bag.title)
  })

  test('a double click on "Take out" leaves the piece that moves up', async () => {
    await fill({ 'NAVY-S': 1, 'NAVY-M': 1, 'NAVY-L': 1 })
    const page = await open('/bag')
    await doubleClick(page, page.getByRole('button', { name: Bag.takeOut }).first(), () => bagHas(page, 2))
    await sleep(500)
    assert.equal((await linesOf(page)).length, 2)
  })

  test('nothing in the header moves when the number comes, also with 30 pieces on a phone', async () => {
    await fill({ 'NAVY-S': 10, 'NAVY-M': 10, 'NAVY-L': 10 })
    const page = await buyer.newPage()
    await page.setViewportSize({ width: 390, height: 844 })
    let answer
    const held = new Promise((resolve) => (answer = resolve))
    await page.route(LOOKS, async (route) => {
      await held
      await route.continue()
    })
    await page.goto(`${shop.origin}/tn/en${product('navy')}`)
    const header = page.getByRole('banner')
    const places = async () => [
      await header.boundingBox(),
      await header.getByText(Header.search).boundingBox(),
      await header.getByRole('link', { name: Header.bag }).boundingBox(),
    ]
    await page.locator('html').evaluate(({ ownerDocument }) => ownerDocument.fonts.ready)
    const before = await places()
    answer()
    await bagHas(page, 30)
    assert.deepEqual(await places(), before)
  })

  test('a click on the bag shows the prices and the pieces of now, not those of the page before it', async () => {
    await fill({ 'NAVY-S': 2 })
    const page = await open(product('navy'))
    await bagHas(page, 2)
    await setStock('NAVY-S', 1)
    await bagLink(page, Header.bag, 2).click()
    await page.getByRole('main').getByText(Bag['not-enough']).waitFor()
    await bagHas(page, 0)
  })

  test('a tab that somebody comes back to has the bag of now', async () => {
    const first = await open(product('navy'))
    await bagHas(first, 0)
    await fill({ 'SAND-S': 2 })
    // A browser without a window never hides a tab, so the test says it.
    await first
      .locator('html')
      .evaluate(({ ownerDocument }) =>
        ownerDocument.dispatchEvent(new ownerDocument.defaultView.Event('visibilitychange')),
      )
    await bagHas(first, 2)
  })

  test('without the API the page of the bag says so, and "Try again" shows the bag once it is back', async () => {
    await fill({ 'NAVY-S': 1 })
    const page = await buyer.newPage()
    await page.route(LOOKS, (route) => route.abort())
    await page.goto(`${shop.origin}/tn/en/bag`)
    await page.getByRole('main').getByText(Bag.failed).waitFor()
    await page.unroute(LOOKS)
    await page.getByRole('button', { name: Unavailable.tryAgain }).click()
    assert.equal((await linesOf(page)).length, 1)
  })

  test('without a script the page says what does not work, and nothing looks as if it did', async () => {
    const plain = await browser.newContext({ javaScriptEnabled: false })
    const sentence = (page) => page.locator('main noscript p').innerText()
    const page = await plain.newPage()
    for (const language of ['ar', 'fr', 'en']) {
      const { AddToBag, Bag } = texts(language)
      await page.goto(`${shop.origin}/tn/${language}${product('navy')}`)
      assert.equal(await sentence(page), AddToBag.noScript)
      assert.equal(await page.getByRole('main').getByRole('button').count(), 0)
      await page.goto(`${shop.origin}/tn/${language}/bag`)
      assert.equal(await sentence(page), Bag.noScript)
      assert.equal(await page.getByText(Bag.loading).isVisible(), false)
    }
    await plain.close()
  })
})
