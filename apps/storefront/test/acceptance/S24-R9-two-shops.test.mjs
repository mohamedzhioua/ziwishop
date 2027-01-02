// S24 and R9: every address begins with the shop, and no shop shows, keeps or buys anything of another one. Two shops sell a coat
// at the same address, with the same codes, in the same category: the built shop front and API answer, in a real browser.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { addToBag, asRead, bagLink, linesOf } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { addProducts } from '../catalogue.mjs'
import { BUYER, costsAtCheckout, fieldOf, numberOn, typedIn, typeIn } from '../checkout.mjs'
import { startShop } from '../shop.mjs'

// `localhost` has two addresses. On a busy computer Node.js gives up the right one after a quarter of a second.
setDefaultAutoSelectFamilyAttemptTimeout(10_000)

// A kept page outlives a restart of the shop front, and other tests keep pages of ZIWI at the same moment. So both shops are new
// ones, and nobody has asked for their addresses.
const word = randomBytes(4).toString('hex')
/** What each shop has for itself: a word in each of its names, and its prices. */
const SHOPS = [
  { at: `first-${word}`, word: `alpha${word}`, prices: { tn: 177_000, fr: 5_900, gb: 4_900 } },
  { at: `other-${word}`, word: `omega${word}`, prices: { tn: 333_000, fr: 3_300, gb: 2_200 } },
]
const [ONE, TWO] = SHOPS
const otherThan = (shop) => SHOPS.find((each) => each !== shop)
/** What both have at the same address. */
const coat = `/products/coat-${word}-navy`
const women = `/categories/women-${word}`
const winter = `/collections/winter-${word}`
const PAGES = ['', '/new', '/new/2', women, `${women}/2`, winter, coat, '/bag', '/checkout', '/order', '/none']
const places = ['tn', 'fr', 'gb'].flatMap((country) => ['ar', 'fr', 'en'].map((language) => ({ country, language })))
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))

/** A price as a page writes it, in any of the three languages. */
const asPrice = (amount, country) => {
  const parts = country === 'tn' ? [amount / 1000, '000'] : [amount / 100, '00']
  return new RegExp(`(?<![\\d.,])${parts[0]}[.,]${parts[1]}(?!\\d)`)
}

const api = await startApi()

describe('two shops in one program', { skip: api === null && 'no database answers' }, () => {
  const settings = { API_URL: api?.origin, FIRST_SHOP: ONE.at }
  let browser
  let front

  /** Staff of a shop ask the API for something. */
  async function staff(shop, path, body) {
    const response = await fetch(`${api.origin}/api/admin/${shop.at}/${path}`, {
      method: path.startsWith('countries/') ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`${path}: ${await response.text()}`)
    return response.json()
  }
  /** Writes into one shop alone. */
  const inShop = (shop) => ({
    ...api,
    run: (statement) =>
      api.run(
        `SELECT set_config('app.shop', (SELECT id::text FROM shop WHERE address = '${shop.at}'), false); ${statement}`,
      ),
  })
  const setPrices = (shop, prices = shop.prices) =>
    api.run(`UPDATE price SET amount = CASE currency
        WHEN 'TND' THEN ${prices.tn} WHEN 'EUR' THEN ${prices.fr} ELSE ${prices.gb} END
      WHERE shop_id = (SELECT id FROM shop WHERE address = '${shop.at}')`)

  before(async () => {
    browser = await openBrowser()
    // Until there is a command that opens a shop.
    await api.run(`WITH made AS (INSERT INTO shop (address) VALUES ('${ONE.at}'), ('${TWO.at}') RETURNING id),
        bar AS (INSERT INTO bar (shop_id) SELECT id FROM made)
      INSERT INTO stock_place (shop_id) SELECT id FROM made`)
    for (const shop of SHOPS) {
      await api.fill('first', shop.word, shop.at)
      await addProducts(inShop(shop), `Shirt ${shop.word}`, 30)
      await setPrices(shop)
      for (const [kind, name, address] of [
        ['categories', 'Women', women],
        ['collections', 'Winter', winter],
      ]) {
        const body = { texts: ['ar', 'fr', 'en'].map((language) => ({ language, name: `${name} ${shop.word}` })) }
        const { id } = await staff(shop, kind, kind === 'categories' ? { ...body, parentId: null } : body)
        const one = kind === 'categories' ? 'category' : 'collection'
        await api.run(`UPDATE ${one} SET address = '${address.split('/').at(-1)}' WHERE id = '${id}'`)
        await api.run(`INSERT INTO product_in_${one} (shop_id, product_id, ${one}_id)
          SELECT shop_id, product_id, '${id}' FROM product_text WHERE language = 'en' AND name LIKE '%${shop.word}%'`)
      }
      // The same address and the same codes in both.
      await api.run(`UPDATE colour SET address = replace(address, 'merino-crew-neck-${shop.word}', 'coat-${word}')`)
      await api.run(`UPDATE variant SET code = replace(upper(code), upper('${shop.word}'), upper('${word}'))`)
    }
    const costs = { version: null, freeFrom: null, returnDays: 30 }
    for (const shop of SHOPS) {
      const [delivery, returnFee] = [8_000, 0].map((amount) => ({ amount, currency: 'TND' }))
      await staff(shop, 'countries/tn', { ...costs, delivery, returnFee })
    }
    front = await startShop(settings)
  })
  after(async () => {
    await browser?.close()
    front?.stop()
    await api.close()
  })

  /** Nothing in it is of the other shop: no name, no address and no price. And no link in it leads out of this one. */
  function isOnly(shop, what, html, country) {
    const other = otherThan(shop)
    for (const theirs of [other.word, `/${other.at}/`, `/${other.at}"`])
      assert.ok(!html.includes(theirs), `${what} has "${theirs}"`)
    if (country) assert.doesNotMatch(html, asPrice(other.prices[country], country), `${what} has a price of the other`)
    for (const [tag, address] of html.matchAll(/<a\b[^>]* href="(\/[^"]*)"/g))
      assert.ok(address === `/${shop.at}` || address.startsWith(`/${shop.at}/`), `${what} leads to ${tag}`)
  }

  /** All pages of a shop in one country and language, each read and looked at. */
  async function visit(shop, { country, language }) {
    const home = `/${shop.at}/${country}/${language}`
    const words = {}
    for (const page of PAGES) {
      const what = home + page
      const status = page === '/none' ? 404 : 200
      let html
      // The menu of each page names the category of this shop. On a busy computer the API can need longer than a page waits for
      // it, and then there is none, or no page: that one is asked for again, and it too has nothing of the other shop.
      for (let tries = 1; ; tries += 1) {
        const response = await fetch(front.origin + what)
        html = await response.text()
        isOnly(shop, what, html, country)
        if (response.status === status && html.includes(`Women ${shop.word}`)) break
        assert.ok(tries < 5, `${what}: ${response.status}, and no menu of its own`)
        await sleep(1_000)
        await front.renew(what).catch(() => {}) // the page of a bag is never kept
      }
      // What sells something has its price.
      if ([coat, women, winter, '/new'].includes(page)) assert.match(html, asPrice(shop.prices[country], country), what)
      if (page === coat) assert.ok(html.match(/<link rel="canonical" href="([^"]*)"/)[1].endsWith(what), what)
      words[page] = html.replaceAll(/<script.*?<\/script>/gs, '')
    }
    return words
  }
  const all = places.flatMap((place) => SHOPS.map((shop) => [shop, place]))
  const visitAll = async () => {
    for (const [shop, place] of all) await visit(shop, place)
  }

  test('each page of each shop names only its own, in every country and language, in turn and all at once', async () => {
    const inTurn = []
    for (const [shop, place] of all) inTurn.push(await visit(shop, place))
    // Both shops in the three languages of a country at once, each page at the same moment in all six.
    for (const at of [0, 6, 12]) {
      const six = all.slice(at, at + 6)
      assert.deepEqual(await Promise.all(six.map(([shop, place]) => visit(shop, place))), inTurn.slice(at, at + 6))
    }
  })

  test('the lists for search engines and the start of each shop name only its own', async () => {
    for (const shop of SHOPS) {
      const list = await (await fetch(`${front.origin}/${shop.at}/sitemap.xml`)).text()
      const files = [...list.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, address]) => address)
      assert.deepEqual(
        files.toSorted(),
        places
          .map(({ country, language }) => `${front.origin}/${shop.at}/${country}/${language}/sitemap.xml`)
          .toSorted(),
      )
      for (const file of files) {
        const text = await (await fetch(file)).text()
        assert.ok(text.includes(`/${shop.at}/tn/ar${coat}<`) || !file.includes('/tn/ar/'), file)
        for (const [, address] of text.matchAll(/(?:<loc>|href=")([^<"]*)/g))
          assert.ok(`${address}/`.startsWith(`${front.origin}/${shop.at}/`), `${file} has ${address}`)
      }
      isOnly(shop, 'the start', await (await fetch(`${front.origin}/${shop.at}`)).text())
    }
  })

  test('after a restart, and after a price changed in one of them, each still has its own', async () => {
    front.stop()
    front = await startShop(settings)
    await visitAll()

    const before = { ...TWO.prices }
    TWO.prices = { tn: 444_000, fr: 4_400, gb: 6_600 }
    await setPrices(TWO)
    for (const shop of SHOPS)
      for (const { country, language } of places)
        for (const page of ['/new', '/new/2', women, `${women}/2`, winter, coat])
          await front.renew(`/${shop.at}/${country}/${language}${page}`)
    await visitAll()
    for (const country of ['tn', 'fr', 'gb']) {
      const html = await (await fetch(`${front.origin}/${TWO.at}/${country}/en${coat}`)).text()
      assert.doesNotMatch(html, asPrice(before[country], country))
    }
  })

  /** Somebody with a browser of their own. */
  async function newBuyer() {
    const context = await browser.newContext()
    context.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    return context
  }
  const { AddToBag, Bag, Checkout, Footer, FollowOrder, Header, List, Ordered } = texts('en')
  const inTunisia = (shop, page = '') => `${front.origin}/${shop.at}/tn/en${page}`
  const addOne = async (page, shop, size) => {
    await page.goto(inTunisia(shop, coat))
    await addToBag(page, size, AddToBag)
  }
  const orderOn = (page) => page.getByRole('main').getByRole('button', { name: Checkout.order })

  test('two bags in one browser, each with its own pieces and its own order', async () => {
    const buyer = await newBuyer()
    const tabs = [await buyer.newPage(), await buyer.newPage()]
    // At the same moment, for the first time in both.
    await Promise.all(SHOPS.map((shop, at) => addOne(tabs[at], shop, ['M', 'S'][at])))
    await Promise.all(SHOPS.map((_, at) => bagLink(tabs[at], Header.bag, 1).waitFor()))
    await addOne(tabs[1], TWO, 'S')
    await bagLink(tabs[1], Header.bag, 2).waitFor()

    for (const [at, shop] of SHOPS.entries()) {
      await tabs[at].goto(inTunisia(shop, '/bag'))
      const lines = await linesOf(tabs[at])
      assert.equal(lines.length, 1)
      assert.ok(lines[0].includes(shop.word) && !lines[0].includes(otherThan(shop).word), lines[0])
      assert.match(lines[0], new RegExp(`Size ${['M', 'S'][at]}\\b`))
    }

    // Both are bought, one after the other, and each order is known in its own shop alone.
    const numbers = []
    for (const [at, shop] of SHOPS.entries()) {
      const page = tabs[at]
      await page.goto(inTunisia(shop, '/checkout'))
      await orderOn(page).waitFor()
      const sum = shop.prices.tn * (at + 1)
      assert.match((await costsAtCheckout(page))[0], asPrice(sum, 'tn'))
      await typeIn(page, Checkout)
      await orderOn(page).click()
      numbers.push(await numberOn(page, Ordered))
      const said = asRead(await page.getByRole('main').innerText())
      assert.ok(said.includes(shop.word) && !said.includes(otherThan(shop).word), said)
      // The bag of the other shop is as it was.
      if (at === 0) {
        await tabs[1].goto(inTunisia(TWO))
        await bagLink(tabs[1], Header.bag, 2).waitFor()
      }
    }
    for (const [at, shop] of SHOPS.entries()) {
      const page = tabs[at]
      await page.goto(inTunisia(shop, '/bag'))
      const last = page.getByRole('main').getByText(Bag.lastOrder.split('{number}')[0])
      await last.waitFor()
      assert.ok((await last.innerText()).includes(numbers[at]))

      for (const [number, isMine] of [
        [numbers[1 - at], false],
        [numbers[at], true],
      ]) {
        await page.goto(inTunisia(shop))
        await page.getByRole('contentinfo').getByRole('link', { name: Footer.followOrder }).click()
        await page.waitForURL(inTunisia(shop, '/order'))
        await fieldOf(page, FollowOrder, 'number').fill(number)
        await fieldOf(page, Checkout, 'email').fill(BUYER.email)
        await page.getByRole('main').getByRole('button', { name: FollowOrder.show }).click()
        const shown = isMine ? number : FollowOrder.wrongPair
        await page.getByRole('main').getByText(shown, { exact: true }).waitFor()
        const said = await page.getByRole('main').innerText()
        assert.equal(said.includes(shop.word), isMine)
        assert.ok(!said.includes(otherThan(shop).word), said)
      }
    }
    await buyer.close()
  })

  test('the country, an order in doubt and what was typed stay in their shop, and are still there after a visit to the other', async () => {
    const buyer = await newBuyer()
    const page = await buyer.newPage()
    const main = page.getByRole('main')

    // The country. Whoever chose Tunisia in one shop is asked again in the other.
    await page.goto(`${front.origin}/${ONE.at}`)
    await main.getByRole('link', { name: 'Tunisia · English' }).click()
    await page.waitForURL(inTunisia(ONE))
    await page.goto(`${front.origin}/${TWO.at}`)
    assert.equal(page.url(), `${front.origin}/${TWO.at}`)
    await main.getByRole('link', { name: 'France · Français' }).click()
    await page.waitForURL(`${front.origin}/${TWO.at}/fr/fr`)
    for (const [shop, home] of [
      [ONE, '/tn/en'],
      [TWO, '/fr/fr'],
    ]) {
      await page.goto(`${front.origin}/${shop.at}`)
      assert.equal(page.url(), `${front.origin}/${shop.at}${home}`)
    }

    // What was typed.
    for (const shop of SHOPS) {
      await addOne(page, shop, 'M')
      await bagLink(page, Header.bag, 1).waitFor()
    }
    await page.goto(inTunisia(ONE, '/checkout'))
    await orderOn(page).waitFor()
    await typeIn(page, Checkout)
    await page.goto(inTunisia(TWO, '/checkout'))
    await orderOn(page).waitFor()
    const nothing = Object.fromEntries(Object.keys(BUYER).map((name) => [name, '']))
    assert.deepEqual(await typedIn(page, Checkout), nothing)
    await page.goto(inTunisia(ONE, '/checkout'))
    await orderOn(page).waitFor()
    assert.deepEqual(await typedIn(page, Checkout), BUYER)

    // An order without an answer. Its bag is full again, and only the bag of this shop speaks of the order.
    await page.route(
      `**/api/shop/${ONE.at}/orders?*`,
      async (route) => {
        await route.fetch()
        await route.abort()
      },
      { times: 1 },
    )
    await orderOn(page).click()
    await main.getByText(Checkout.unsure, { exact: true }).waitFor()
    await addOne(page, ONE, 'S')
    await bagLink(page, Header.bag, 1).waitFor()
    const inDoubt = main.getByText(Bag.lastOrderInDoubt.split('{number}')[0])
    await page.goto(inTunisia(TWO, '/bag'))
    assert.equal((await linesOf(page)).length, 1)
    await sleep(1_000) // it would ask for the order after the bag
    assert.equal(await inDoubt.count(), 0)
    // An order there has its answer, and that ends no doubt in this one.
    await page.goto(inTunisia(TWO, '/checkout'))
    await orderOn(page).waitFor()
    await typeIn(page, Checkout)
    await orderOn(page).click()
    await numberOn(page, Ordered)
    await page.goto(inTunisia(ONE, '/bag'))
    await inDoubt.waitFor()
    await buyer.close()
  })

  test('what was typed in one shop is forgotten after half an hour, whichever shop the tab is in by then', async () => {
    const buyer = await newBuyer()
    const page = await buyer.newPage()
    await addOne(page, ONE, 'M')
    await bagLink(page, Header.bag, 1).waitFor()
    await page.goto(inTunisia(ONE, '/checkout'))
    await orderOn(page).waitFor()
    await typeIn(page, Checkout)
    await page.goto(inTunisia(TWO))
    const kept = () =>
      page.locator('html').evaluate(({ ownerDocument }) => JSON.stringify(ownerDocument.defaultView.sessionStorage))
    assert.ok((await kept()).includes(BUYER.town))
    // As if the last key had been 31 minutes ago.
    await page.locator('html').evaluate(({ ownerDocument }) => {
      const { sessionStorage } = ownerDocument.defaultView
      for (const [key, value] of Object.entries(sessionStorage)) {
        const { typed, at } = JSON.parse(value)
        sessionStorage.setItem(key, JSON.stringify({ typed, at: at - 31 * 60_000 }))
      }
    })
    await page.reload()
    await bagLink(page, Header.bag, 0).waitFor()
    assert.ok(!(await kept()).includes(BUYER.town))
    await buyer.close()
  })

  test('the menu, a second page, back, forward and another country never lead to the other shop', async () => {
    const buyer = await newBuyer()
    const page = await buyer.newPage()
    const main = page.getByRole('main')
    /** The page that is open is at this address, and a buyer reads nothing of the other shop. */
    const isAt = async (shop, path, title) => {
      await page.waitForURL(`${front.origin}/${shop.at}${path}`)
      await page.getByRole('heading', { level: 1, name: title }).waitFor()
      isOnly(shop, path, await page.locator('html').evaluate((html) => html.outerHTML))
    }
    const groupOf = (shop) => `Women ${shop.word}`

    for (const shop of SHOPS) {
      await page.goto(inTunisia(shop))
      await page
        .getByRole('banner')
        .getByRole('link', { name: groupOf(shop) })
        .first()
        .click()
      await isAt(shop, `/tn/en${women}`, groupOf(shop))
      await main.getByRole('link', { name: List.next }).click()
      await isAt(shop, `/tn/en${women}/2`, groupOf(shop))
      await page.goBack()
      await isAt(shop, `/tn/en${women}`, groupOf(shop))
      await page.goForward()
      await isAt(shop, `/tn/en${women}/2`, groupOf(shop))
      await page.goto(inTunisia(shop, coat))
      await isAt(shop, `/tn/en${coat}`, shop.word)

      // Another country and language, and the product stays.
      await page.getByRole('contentinfo').getByRole('link', { name: 'France · Français' }).click()
      await isAt(shop, `/fr/fr${coat}`, shop.word)
      await page.getByRole('contentinfo').getByRole('link', { name: 'المملكة المتحدة · العربية' }).click()
      await isAt(shop, `/gb/ar${coat}`, shop.word)
    }

    // One tab was in both: back from the second into the first, and forward again.
    await page.goto(inTunisia(ONE, coat))
    await page.goto(inTunisia(TWO, coat))
    await page.goBack()
    await isAt(ONE, `/tn/en${coat}`, ONE.word)
    await bagLink(page, Header.bag, 0).waitFor()
    await page.goForward()
    await isAt(TWO, `/tn/en${coat}`, TWO.word)
    await buyer.close()
  })

  test('"/" leads to the first shop, each wrong address is "not found", and none leads out or goes round', async () => {
    // `fetch` evens out a backslash and two slashes before it asks. This asks for exactly the path that is given.
    const ask = (path) =>
      new Promise((resolve, reject) => {
        const { hostname, port } = new URL(front.origin)
        request({ hostname, port, path }, (response) => {
          let html = ''
          response.setEncoding('utf8').on('data', (part) => (html += part))
          response.on('end', () => resolve({ status: response.statusCode, to: response.headers.location, html }))
        })
          .on('error', reject)
          .end()
      })
    const first = await ask('/')
    assert.deepEqual([first.status, first.to], [307, `/${ONE.at}`])

    // `first-shop` stands for the address of the first one.
    const wrong =
      String.raw`/nobody /nobody/tn/ar /NOBODY/tn/ar /tn/ar /tn /api/health /zi.wi/tn/ar /zi%2Ewi /%D9%8 /first-shop%D9%8/tn/ar
      //evil.example //evil.example/tn/ar /\evil.example /%5Cevil.example /%2F%2Fevil.example /evil.example//first-shop
      /first-shop//evil.example /first-shop/\evil.example /first-shop/%2F%2Fevil.example /first-shop/tn//evil.example /first-shop/tn/ar//evil.example
      /FIRST-SHOP//evil.example /first-shop/../evil.example /first-shop/@evil.example /first-shop/tn/ar/%D9%8`
        .replaceAll('first-shop', ONE.at)
        .replaceAll('FIRST-SHOP', ONE.at.toUpperCase())
    for (const start of wrong.split(/\s+/)) {
      let [address, steps] = [start, 0]
      for (;;) {
        const { status, to, html } = await ask(address)
        if (!to) {
          assert.equal(status, 404, start)
          const own = address.toLowerCase().startsWith(`/${ONE.at}/`)
          const body = html.match(/<body.*?<\/body>/s)[0].replaceAll(/<script.*?<\/script>/gs, '')
          if (own) isOnly(ONE, start, body)
          // Without a shop: the sentence in three languages, and no name, logo or link of any shop.
          else {
            for (const language of ['ar', 'fr', 'en']) assert.ok(body.includes(texts(language).NotFound.heading), start)
            assert.doesNotMatch(body, /<a\b|<svg|<img|ziwi|first-/i, start)
          }
          break
        }
        const next = new URL(to, front.origin)
        assert.equal(next.origin, front.origin, `${start} leads to ${to}`)
        assert.ok((steps += 1) < 5, `${start} goes round in a circle`)
        address = next.pathname + next.search
      }
    }
  })
})
