// What can go wrong between a press and the bag, in a real browser: two presses at once, an answer that is lost, a refusal,
// and pieces that cannot be bought any more. The need itself is tested in acceptance/B1-B8-bag.test.mjs.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { after, before, beforeEach, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../api/test/support/running-api.mjs'
import { addToBag, asRead, bagLink, clicksAgain, costsOf, linesOf, setCountry } from './bag.mjs'
import { openBrowser } from './browser.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const product = (colour) => `/products/merino-crew-neck-${word}-${colour}`
const code = (variant) => `MERINO-${variant}-${word}`.toUpperCase()
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
const { AddToBag, Bag, Header, Refused, Unavailable } = texts('en')
const LINES = '**/api/shop/ziwi/bag/lines?*'
const LOOKS = '**/api/shop/ziwi/bag?*'

const api = await startApi()

describe('the bag, when something is in the way', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  let buyer
  /** So many milliseconds each answer to a change takes on its way from the API to the shop. */
  let slowness = 0
  const between = createServer((asked, answer) => {
    const { method, url, headers } = asked
    const onward = request(api.origin + url, { method, headers }, async (given) => {
      if (method !== 'GET') await sleep(slowness)
      answer.writeHead(given.statusCode, given.headers)
      given.pipe(answer)
    })
    onward.on('error', () => answer.destroy())
    asked.pipe(onward)
  })
  before(async () => {
    browser = await openBrowser()
    await new Promise((resolve) => between.listen(0, '127.0.0.1', resolve))
    shop = await startShop({ API_URL: `http://127.0.0.1:${between.address().port}` })
    await api.fill('first', word)
    await setCountry(api, 'tn', { delivery: 8_000, freeFrom: 900_000 })
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    between.closeAllConnections()
    between.close()
    await api.close()
  })
  beforeEach(async () => {
    await buyer?.close()
    slowness = 0
    buyer = await browser.newContext()
    buyer.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    await api.run(`UPDATE stock SET pieces = 10; UPDATE variant SET for_sale = true`)
  })

  test('no address behind that of a shop leads to the routes of staff', async () => {
    const { hostname, port } = new URL(shop.origin)
    // `fetch` evens out the dots before it asks. This asks for exactly the path that is given.
    const statusOf = (path) =>
      new Promise((resolve, reject) => {
        const asked = request({ hostname, port, path }, (answer) => {
          answer.resume()
          resolve(answer.statusCode)
        })
        asked.on('error', reject).end()
      })
    assert.equal(await statusOf('/api/shop/ziwi/addresses'), 200)
    for (const back of ['../..', '%2e%2e/%2e%2e', '..%2f..', '..%5c..', '%2e%2e%2f%2e%2e']) {
      const status = await statusOf(`/api/shop/ziwi/${back}/admin/ziwi/products`)
      assert.ok([307, 308, 400, 404].includes(status), `${back}: ${status}`)
    }
  })

  const open = async (address, language = 'en') => {
    const page = await buyer.newPage()
    await page.goto(`${shop.origin}/ziwi/tn/${language}${address}`)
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
      const lines = `${api.origin}/api/shop/ziwi/bag/lines?country=tn&language=en`
      status = (await fetch(lines, { method: 'POST', headers, body: sent })).status
    }
    return async () => {
      await api.run(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE datname = current_database() AND pid <> pg_backend_pid() AND query LIKE '%pg_sleep(60)%'`)
      assert.equal(await held, 'let go')
    }
  }
  /** A browser without a window never hides a tab and never leaves one, so the test says it. */
  const happens = (page, event) =>
    page.locator('html').evaluate(({ ownerDocument }, event) => {
      const view = ownerDocument.defaultView
      const at = event === 'visibilitychange' ? ownerDocument : view
      at.dispatchEvent(new view.Event(event))
    }, event)
  /** Writes down what a screen reader hears from now on. Gives the function that reads it. */
  const hear = async (page) => {
    const html = page.locator('html')
    await html.evaluate(({ ownerDocument }) => {
      const view = ownerDocument.defaultView
      view.heard = []
      const listen = () => {
        for (const { textContent } of ownerDocument.querySelectorAll('main [role=status]'))
          if (textContent && !view.heard.includes(textContent)) view.heard.push(textContent)
      }
      new view.MutationObserver(listen).observe(ownerDocument.body, {
        subtree: true,
        childList: true,
        characterData: true,
      })
    })
    return async () => (await html.evaluate(({ ownerDocument }) => ownerDocument.defaultView.heard)).map(asRead)
  }
  /** Waits until this is so. */
  const until = async (isSo, what) => {
    for (const end = Date.now() + 15_000; Date.now() < end; await sleep(100)) if (await isSo()) return
    assert.fail(what)
  }
  /** Keeps every change of this page back until the function that this gives is called. */
  const keepBack = async (page) => {
    let letGo
    const free = new Promise((resolve) => (letGo = resolve))
    await page.route(LINES, async (route) => {
      await free
      await route.continue()
    })
    return letGo
  }
  /** From now on every change of this page is made, but no answer comes back, and no look at the bag has one either. */
  const loseAnswers = async (page) => {
    await page.route(LINES, async (route) => {
      await route.fetch()
      await route.abort()
    })
    await page.route(LOOKS, (route) => route.abort())
  }
  /** What a screen reader calls a line. */
  const called = (colour, size) => `Merino crew-neck ${word} – ${colour} – ${size}`
  /** So many pieces go into the bag of this buyer, without a page. */
  const fill = async (pieces, language = 'en') => {
    for (const [variant, count] of Object.entries(pieces)) {
      const answer = await buyer.request.post(
        `${shop.origin}/api/shop/ziwi/bag/lines?country=tn&language=${language}`,
        {
          data: { code: await codeOf(variant), pieces: count },
        },
      )
      assert.equal(answer.status(), 200, await answer.text())
    }
  }
  /** As the shop writes it. */
  const codeOf = async (variant) => {
    const [colour, size] = variant.toLowerCase().split('-')
    const address = `merino-crew-neck-${word}-${colour}`
    const response = await fetch(`${api.origin}/api/shop/ziwi/products/${address}?country=tn&language=en`)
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
    await sleep(700)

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
    // The number that was known last stays.
    await bagHas(page, 2)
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

  test('what may be in the bag already is not added again, also when the bag was seen in between', async () => {
    const page = await open(product('navy'))
    const main = page.getByRole('main')
    await bagHas(page, 0)
    await page.route(LINES, async (route) => {
      await route.fetch()
      await route.abort()
    })
    await page.route(LOOKS, (route) => route.abort())
    await addToBag(page, 'M', AddToBag)
    await main.getByText(Refused.unsure).waitFor()
    await page.unroute(LINES)
    await page.unroute(LOOKS)
    // The buyer was in another app, and comes back.
    await happens(page, 'visibilitychange')
    await bagHas(page, 1)
    await sleep(700)
    await add(page).click()
    await main.getByText(AddToBag.added).waitFor()
    await sleep(700)
    await bagHas(page, 1)
    // And the next one is a wish of its own.
    await add(page).click()
    await bagHas(page, 2)
  })

  test('a piece that may be in the bag already is no longer in doubt once the bag has shown it', async () => {
    const page = await open(product('navy'))
    await bagHas(page, 0)
    await loseAnswers(page)
    await addToBag(page, 'M', AddToBag)
    await page.getByRole('main').getByText(Refused.unsure).waitFor()
    await page.unrouteAll()
    await page.getByRole('banner').getByRole('link').last().click()
    await bagHas(page, 1)
    await page.getByRole('button', { name: Bag.more }).click()
    await bagHas(page, 2)
  })

  test('"One fewer" without an answer takes one piece out, and not two with the next try', async () => {
    await fill({ 'NAVY-S': 5 })
    const page = await open('/bag')
    const main = page.getByRole('main')
    const fewer = page.getByRole('button', { name: Bag.fewer })
    await bagHas(page, 5)
    await loseAnswers(page)
    await fewer.click()
    await main.getByText(Refused.failed).waitFor()
    await page.unrouteAll()
    await fewer.click()
    await bagHas(page, 4)
    await sleep(500)
    await bagHas(page, 4)
    assert.equal(await main.getByText(Refused.failed).count(), 0)

    // The same, when the click also brings the window to the front: its look comes first, but the buyer saw nothing of it.
    await loseAnswers(page)
    await fewer.click()
    await main.getByText(Refused.failed).waitFor()
    await page.unrouteAll()
    await page.route(LOOKS, async (route) => {
      await sleep(500)
      await route.continue()
    })
    await happens(page, 'focus')
    await fewer.click()
    await bagHas(page, 3)
    await sleep(1_000)
    await bagHas(page, 3)
    await page.unrouteAll()

    // Once the line has shown what became of it, a press is a new wish.
    await loseAnswers(page)
    await fewer.click()
    await main.getByText(Refused.failed).waitFor()
    await page.unrouteAll()
    await happens(page, 'online')
    await bagHas(page, 2)
    await fewer.click()
    await bagHas(page, 1)
  })

  test('two presses on "One fewer" in a row take out two, also when the first gets no answer', async () => {
    await fill({ 'NAVY-S': 4 })
    const page = await open('/bag')
    const fewer = page.getByRole('button', { name: Bag.fewer })
    await bagHas(page, 4)
    await page.route(LOOKS, (route) => route.abort(), { times: 1 })
    await page.route(
      LINES,
      async (route) => {
        await sleep(1_000)
        await route.fetch()
        await route.abort()
      },
      { times: 1 },
    )
    await fewer.click()
    await fewer.click()
    await bagHas(page, 2)
  })

  test('each refusal is a sentence in the language of the buyer', async () => {
    for (const language of ['ar', 'fr', 'en']) {
      const { AddToBag, Refused } = texts(language)
      await buyer.clearCookies()
      await api.run('UPDATE stock SET pieces = 10; UPDATE variant SET for_sale = true')
      const navy = await open(product('navy'), language)
      const sand = await open(product('sand'), language)
      const presses = async (page, size, sentence) => {
        // Right after an answer a press counts as the second one of a double tap.
        await sleep(700)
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
      // And by now the one that the buyer has is gone too.
      await setStock('NAVY-S', 0)
      await presses(navy, 'S', Refused.soldOut)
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

  test('a double tap that comes as two single clicks counts once too', async () => {
    const navy = await open(product('navy'))
    await addToBag(navy, 'M', AddToBag)
    await bagHas(navy, 1)
    await sleep(700)
    await clicksAgain(navy, 'main button')
    await add(navy).click()
    await bagHas(navy, 2)
    await sleep(1_000)
    await bagHas(navy, 2)

    await fill({ 'NAVY-S': 1, 'NAVY-L': 1 })
    const page = await open('/bag')
    await bagHas(page, 4)
    await clicksAgain(page, 'main li > div > div > button')
    await page.getByRole('button', { name: Bag.takeOut }).first().click()
    await bagHas(page, 2)
    await sleep(1_000)
    assert.equal((await linesOf(page)).length, 2)
  })

  test('a screen reader hears which size it is, and nothing about a line that is gone', async () => {
    await fill({ 'NAVY-S': 1, 'NAVY-M': 1 })
    const page = await open('/bag')
    const main = page.getByRole('main')
    const [small, medium] = [called('Navy', 'S'), called('Navy', 'M')]
    const steps = (name) => main.getByRole('group', { name: `${Bag.quantity} – ${name}`, exact: true })
    const takeOut = (name) => main.getByRole('button', { name: `${Bag.takeOut} – ${name}`, exact: true })
    const heard = await hear(page)
    await steps(small).getByRole('button', { name: Bag.more }).click()
    await bagHas(page, 3)
    await takeOut(medium).click()
    await bagHas(page, 2)
    await until(async () => (await heard()).length === 2, 'not two things were said')
    assert.deepEqual(await heard(), [`${small}: 2 pieces`, Bag.takenOut.replace('{name}', medium)])

    await sleep(700)
    const letGo = await keepBack(page)
    await takeOut(small).click()
    await steps(small).getByRole('button', { name: Bag.more }).click()
    letGo()
    await main.getByText(Bag.empty).waitFor()
    await sleep(500)
    assert.deepEqual((await heard()).slice(2), [Bag.takenOut.replace('{name}', small)])
    await bagHas(page, 0)
  })

  test('"One more" takes nothing out that another window put in, and looks pale while it waits', async () => {
    await fill({ 'NAVY-S': 1 })
    const page = await open('/bag')
    const more = page.getByRole('button', { name: Bag.more })
    await more.waitFor()
    await fill({ 'NAVY-S': 3 })
    await more.click()
    await bagHas(page, 5)

    const letGo = await keepBack(page)
    const opacity = () =>
      page
        .getByRole('main')
        .getByRole('group')
        .evaluate((steps) => Number(steps.ownerDocument.defaultView.getComputedStyle(steps).opacity))
    assert.equal(await opacity(), 1)
    await more.click()
    await until(async () => (await opacity()) < 1, 'the steps never look pale')
    // It takes a press all the same.
    assert.equal(await more.getAttribute('aria-disabled'), null)
    await more.click()
    letGo()
    await bagHas(page, 7)
    await until(async () => (await opacity()) === 1, 'the steps stay pale')
  })

  test('the keyboard goes to the name of a line that has just sold out', async () => {
    await fill({ 'NAVY-S': 1, 'NAVY-M': 1 })
    const page = await open('/bag')
    const more = page.getByRole('button', { name: Bag.more })
    await more.last().waitFor()
    await setStock('NAVY-M', 0)
    await more.last().press('Enter')
    await page.getByRole('main').getByText(Bag['sold-out']).waitFor()
    await page.getByText(Refused.soldOut).waitFor()
    assert.ok(asRead(await page.locator('li:has(h2:focus)').innerText()).includes('Size M'))
  })

  test('a tab that keeps the others waiting stops no look, and a change says that it did not work', async () => {
    await fill({ 'NAVY-S': 1 })
    const stuck = await open(product('sand'))
    await stuck.locator('html').evaluate(({ ownerDocument }) => {
      void ownerDocument.defaultView.navigator.locks.request('bag-ziwi', () => new Promise(() => {}))
    })
    const page = await open('/bag')
    const more = page.getByRole('button', { name: Bag.more })
    await more.click()
    await page.getByText(Refused.failed).waitFor()
    await bagHas(page, 1)
    await stuck.close()
    await more.click()
    await bagHas(page, 2)

    // A browser that keeps nothing of this shop refuses the lock at once.
    const shut = await buyer.newPage()
    await shut.addInitScript(
      `navigator.locks.request = () => Promise.reject(new DOMException('not here', 'SecurityError'))`,
    )
    await shut.goto(`${shop.origin}/ziwi/tn/en/bag`)
    await bagHas(shut, 2)
    await shut.getByRole('button', { name: Bag.more }).click()
    await shut.getByText(Refused.failed).waitFor()
  })

  test('a page that is left right after the press leaves the piece in the bag', async () => {
    const page = await open(product('navy'))
    await bagHas(page, 0)
    slowness = 1_500
    // It goes on to another page as soon as the question is on its way.
    await page.locator('html').evaluate(
      ({ ownerDocument }, next) => {
        const view = ownerDocument.defaultView
        const ask = view.fetch
        view.fetch = (question, ...more) => {
          const answer = ask(question, ...more)
          if (question.method === 'POST') view.location.href = next
          return answer
        }
      },
      `${shop.origin}/ziwi/tn/en${product('sand')}`,
    )
    await addToBag(page, 'M', AddToBag)
    await page.waitForURL(/sand$/)
    await sleep(3_000)
    assert.equal((await linesOf(await open('/bag'))).length, 1)
  })

  test('a look that fails leaves the bag on the page and says so, until there is a connection again', async () => {
    await fill({ 'NAVY-S': 1 })
    const page = await open('/bag')
    const main = page.getByRole('main')
    await bagHas(page, 1)
    await page.route(LOOKS, (route) => route.abort())
    await sleep(200)
    await happens(page, 'focus')
    await main.getByText(Bag.old).waitFor()
    assert.equal((await linesOf(page)).length, 1)
    await bagHas(page, 1)
    await page.unroute(LOOKS)
    await fill({ 'NAVY-S': 1 })
    await happens(page, 'online')
    await bagHas(page, 2)
    assert.equal(await main.getByText(Bag.old).count(), 0)
  })

  test('a refusal is also heard when another size was chosen meanwhile, and names its own', async () => {
    const page = await open(product('navy'))
    const said = page.getByRole('main').getByRole('status')
    await setStock('NAVY-M', 0)
    let letGo = await keepBack(page)
    await addToBag(page, 'M', AddToBag)
    await page.getByRole('radiogroup').getByText('L', { exact: true }).click()
    letGo()
    const refused = `Size M: ${Refused.soldOut}`
    await until(async () => asRead(await said.innerText()) === refused, 'nothing was said of M')

    // And the answer for L does not wipe it away.
    await page.unroute(LINES)
    await sleep(700)
    letGo = await keepBack(page)
    await addToBag(page, 'M', AddToBag)
    await addToBag(page, 'L', AddToBag)
    letGo()
    await bagHas(page, 1)
    const both = `${refused} ${AddToBag.added} ${called('Navy', 'L')} ${AddToBag.toBag}`
    await until(async () => asRead(await said.innerText()) === both, `not "${both}"`)
  })

  test('whoever opens the page of the bag asks for it once', async () => {
    await fill({ 'NAVY-S': 1 })
    const page = await buyer.newPage()
    let looks = 0
    page.on('request', (asked) => {
      if (/\/api\/shop\/ziwi\/bag\?country=tn/.test(asked.url())) looks += 1
    })
    await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
    await linesOf(page)
    await sleep(700)
    assert.equal(looks, 1)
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
    await page.goto(`${shop.origin}/ziwi/tn/en${product('navy')}`)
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
    await happens(first, 'visibilitychange')
    await bagHas(first, 2)
    // Two windows stand side by side: neither was hidden.
    await fill({ 'SAND-S': 1 })
    await sleep(200)
    await happens(first, 'focus')
    await bagHas(first, 3)
  })

  test('without the API the page of the bag says so, and "Try again" shows the bag once it is back', async () => {
    await fill({ 'NAVY-S': 1 })
    const page = await buyer.newPage()
    await page.route(LOOKS, (route) => route.abort())
    await page.goto(`${shop.origin}/ziwi/tn/en/bag`)
    await page.getByRole('main').getByText(Bag.failed).waitFor()
    await page.unroute(LOOKS)
    await page.getByRole('button', { name: Unavailable.tryAgain }).press('Enter')
    assert.equal((await linesOf(page)).length, 1)
    // The button is gone, and the keyboard goes to the title.
    assert.equal(await page.locator('h1:focus').innerText(), Bag.title)
  })

  test('without a script the page says what does not work, and nothing looks as if it did', async () => {
    const plain = await browser.newContext({ javaScriptEnabled: false })
    const sentence = (page) => page.locator('main noscript p').innerText()
    const page = await plain.newPage()
    for (const language of ['ar', 'fr', 'en']) {
      const { AddToBag, Bag } = texts(language)
      await page.goto(`${shop.origin}/ziwi/tn/${language}${product('navy')}`)
      assert.equal(await sentence(page), AddToBag.noScript)
      assert.equal(await page.getByRole('main').getByRole('button').count(), 0)
      await page.goto(`${shop.origin}/ziwi/tn/${language}/bag`)
      assert.equal(await sentence(page), Bag.noScript)
      assert.equal(await page.getByText(Bag.loading).isVisible(), false)
    }
    await plain.close()
  })
})
