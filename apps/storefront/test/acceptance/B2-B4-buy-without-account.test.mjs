// B2 and B4: a buyer without an account gets an order number, for a delivery to their home. In a real browser as wide as a phone,
// with the built API on a database of its own. The buyers do not exist.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { after, before, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { addToBag, asRead, bagLink, setCountry } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { BUYER, costsAtCheckout, fieldOf, isTrue, numberOn, saidOf, typedIn, typeIn } from '../checkout.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const product = `/products/merino-crew-neck-${word}-navy`
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))

const api = await startApi()

describe('the checkout', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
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

  async function newBuyer() {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    context.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    return context
  }

  test('a buyer without an account gets an order number', async () => {
    for (const { language, one, delivery, total } of [
      { language: 'ar', one: '177,000 د.ت.', delivery: '8,000 د.ت.', total: '185,000 د.ت.' },
      { language: 'fr', one: '177,000 DT', delivery: '8,000 DT', total: '185,000 DT' },
      { language: 'en', one: 'TND 177.000', delivery: 'TND 8.000', total: 'TND 185.000' },
    ]) {
      const { AddToBag, Bag, Checkout, Header, Ordered } = texts(language)
      const buyer = await newBuyer()
      const page = await buyer.newPage()
      const main = page.getByRole('main')
      await page.goto(`${shop.origin}/ziwi/tn/${language}${product}`)
      await addToBag(page, 'M', AddToBag)
      await bagLink(page, Header.bag, 1).click()
      await main.getByRole('link', { name: Bag.toCheckout }).click()
      await page.waitForURL(new RegExp(`/ziwi/tn/${language}/checkout$`))
      const button = main.getByRole('button', { name: Checkout.order })
      await button.waitFor()

      // Everything that the buyer agrees to stands there, and why the phone number is asked for.
      assert.deepEqual(await costsAtCheckout(page), [one, delivery, total])
      const all = asRead(await main.innerText())
      for (const sentence of [Checkout.home, Checkout.cash, Checkout.agree])
        assert.ok(all.includes(asRead(sentence)), sentence)
      assert.match(all, /\b30 /)
      assert.deepEqual(await saidOf(page, Checkout, 'phone'), [Checkout.phoneWhy])

      // What is missing is said at its field, and the keyboard goes to the first one.
      await button.click()
      await main.getByText(Checkout.missing.email).waitFor()
      for (const name of ['email', 'phone', 'name', 'addressLine1', 'town'])
        assert.equal((await saidOf(page, Checkout, name)).at(-1), Checkout.missing[name], `${language}: ${name}`)
      assert.deepEqual(await saidOf(page, Checkout, 'addressLine2'), [])
      assert.equal(await page.locator('input:focus').getAttribute('name'), 'email')

      // What was typed is kept, and what was put right says nothing any more.
      await typeIn(page, Checkout, { ...BUYER, email: 'amal' })
      await sleep(700)
      await button.click()
      await main.getByText(Checkout.notValidEmail).waitFor()
      assert.deepEqual(await typedIn(page, Checkout), { ...BUYER, email: 'amal' })
      assert.deepEqual(await saidOf(page, Checkout, 'town'), [])

      await fieldOf(page, Checkout, 'email').fill(BUYER.email)
      await sleep(700)
      await button.click()
      const number = await numberOn(page, Ordered)
      assert.equal(await page.locator('h1:focus').innerText(), Ordered.title)
      const said = asRead(await main.innerText())
      for (const part of [asRead(Ordered.nextAbout), 'M', one, total])
        assert.ok(said.includes(part), `no "${part}" in ${said}`)
      await bagLink(page, Header.bag, 0).waitFor()
      await isTrue(
        api,
        `SELECT count(*) = 1 FROM "order" JOIN order_address ON order_id = "order".id WHERE number = '${number}'
          AND language = '${language}' AND email = '${BUYER.email}' AND phone = '${BUYER.phone}' AND name = '${BUYER.name}'
          AND address_line1 = '${BUYER.addressLine1}' AND address_line2 = '${BUYER.addressLine2}' AND town = '${BUYER.town}'`,
      )

      // Nothing of the buyer is left where somebody else could read it.
      const left = await page.locator('html').evaluate(({ ownerDocument }) => {
        const { history, location, sessionStorage, localStorage } = ownerDocument.defaultView
        const kept = [JSON.stringify(history.state), JSON.stringify({ ...sessionStorage, ...localStorage })]
        return [location.href, ownerDocument.title, ...kept, ownerDocument.body.innerText].join('\n')
      })
      for (const typed of [...Object.values(BUYER), encodeURIComponent(BUYER.email)]) {
        assert.ok(!left.includes(typed), `"${typed}" is still in ${left}`)
        assert.ok(!shop.log().includes(typed), `"${typed}" is in the log of the shop`)
      }

      // "Back" leads to the empty bag, and so does the checkout when it is loaded again. Both name the order.
      const last = main.getByText(asRead(Bag.lastOrder.split('{number}')[0]))
      await page.goBack()
      await last.waitFor()
      assert.ok((await last.innerText()).includes(number))
      await page.goto(`${shop.origin}/ziwi/tn/${language}/checkout`)
      await page.waitForURL(/\/bag$/)
      await last.waitFor()
      assert.ok((await last.innerText()).includes(number))
      await main.getByText(Bag.empty).waitFor()
      await buyer.close()
    }
  })

  test('where nobody can buy yet, whoever comes to the address by hand reads why', async () => {
    const { AddToBag, Bag, Checkout, Header } = texts('fr')
    const buyer = await newBuyer()
    const page = await buyer.newPage()
    const main = page.getByRole('main')
    await page.goto(`${shop.origin}/ziwi/fr/fr${product}`)
    await addToBag(page, 'M', AddToBag)
    await bagLink(page, Header.bag, 1).click()
    await main.getByText(Bag.noCheckout).waitFor()
    assert.equal(await main.getByRole('link', { name: Bag.toCheckout }).count(), 0)
    await page.goto(`${shop.origin}/ziwi/fr/fr/checkout`)
    for (const reason of [Bag.noCheckout, Bag['no-delivery'], Bag['no-way-to-pay']])
      await main.getByText(reason).waitFor()
    assert.equal(await main.getByRole('textbox').count(), 0)
    await main.getByRole('link', { name: Checkout.toBag }).click()
    await page.waitForURL(/\/ziwi\/fr\/fr\/bag$/)
    await buyer.close()
  })

  test('nobody keeps the page, no search engine lists it, and no page of another address shows it in a frame', async () => {
    const address = `${shop.origin}/ziwi/tn/en/checkout`
    const response = await fetch(address)
    assert.match(response.headers.get('cache-control'), /\bno-store\b/)
    assert.match(await response.text(), /<meta name="robots" content="noindex"\/>/)
    assert.ok(!(await (await fetch(`${shop.origin}/ziwi/tn/en/sitemap.xml`)).text()).includes('/checkout'))

    // The bag too: from there a click leads to the checkout inside the same frame.
    const other = createServer((_, answer) => {
      answer.setHeader('content-type', 'text/html')
      answer.end(`<iframe src="${address}"></iframe><iframe src="${shop.origin}/ziwi/tn/en/bag"></iframe>`)
    })
    await new Promise((resolve) => other.listen(0, '127.0.0.1', resolve))
    try {
      const page = await browser.newPage()
      const refused = []
      page.on('console', (line) => line.text().includes('frame-ancestors') && refused.push(line.text()))
      await page.goto(`http://127.0.0.1:${other.address().port}`)
      for (const end = Date.now() + 15_000; refused.length < 2 && Date.now() < end;) await sleep(100)
      assert.equal(refused.length, 2)
      await page.close()
    } finally {
      other.closeAllConnections()
      other.close()
    }
  })
})
