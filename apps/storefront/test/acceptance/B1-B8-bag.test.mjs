// B1 and B8: the bag shows size, colour, quantity and the full cost, and an empty one leads on. A buyer uses it here in a real
// browser. The built API answers on a database of its own, and the cookie of the bag is the browser's own.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { addToBag, asRead, bagLink, costsOf, linesOf, setCountry } from '../bag.mjs'
import { openBrowser } from '../browser.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const product = `/products/merino-crew-neck-${word}-navy`
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))

const api = await startApi()

describe('the bag', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    // One piece costs 177 dinars. Three of them are sent for nothing.
    await setCountry(api, 'tn', { delivery: 8_000, freeFrom: 531_000 })
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    await api.close()
  })

  /** A buyer with a browser of their own. */
  async function newBuyer() {
    const context = await browser.newContext()
    context.setDefaultTimeout(60_000) // the whole check may keep the computer busy
    return context
  }

  test('the bag shows every cost, and an empty bag leads on', async () => {
    for (const { language, name, colour, one, three, delivery, withDelivery } of [
      {
        language: 'ar',
        name: `كنزة ميرينو بياقة مستديرة ${word}`,
        colour: 'كحلي',
        one: '177,000 د.ت.',
        three: '531,000 د.ت.',
        delivery: '8,000 د.ت.',
        withDelivery: '185,000 د.ت.',
      },
      {
        language: 'fr',
        name: `Pull col rond en mérinos ${word}`,
        colour: 'Bleu marine',
        one: '177,000 DT',
        three: '531,000 DT',
        delivery: '8,000 DT',
        withDelivery: '185,000 DT',
      },
      {
        language: 'en',
        name: `Merino crew-neck ${word}`,
        colour: 'Navy',
        one: 'TND 177.000',
        three: 'TND 531.000',
        delivery: 'TND 8.000',
        withDelivery: 'TND 185.000',
      },
    ]) {
      const { AddToBag, Bag, Header, List } = texts(language)
      const home = `/ziwi/tn/${language}`
      const buyer = await newBuyer()
      const page = await buyer.newPage()
      const main = page.getByRole('main')

      // An empty bag leads to New, because something is new.
      await page.goto(shop.origin + home)
      await bagLink(page, Header.bag, 0).click()
      await page.getByRole('heading', { level: 1, name: Bag.title }).waitFor()
      await main.getByText(Bag.empty).waitFor()
      assert.equal(await main.getByRole('link', { name: List.toNew }).getAttribute('href'), `${home}/new`)

      // Without a size the button says what is missing, and a press on it leads there.
      await page.goto(shop.origin + home + product)
      await page.getByRole('button', { name: AddToBag.chooseSize }).click()
      await main.getByText(AddToBag.chooseFirst).waitFor()
      assert.match(await page.locator('input:focus').inputValue(), /-S/)
      await bagLink(page, Header.bag, 0).waitFor()

      await addToBag(page, 'M', AddToBag)
      const said = main.getByRole('status').filter({ hasText: AddToBag.added })
      assert.equal(
        asRead(await said.innerText()),
        asRead(`${AddToBag.added} ${name} – ${colour} – M ${AddToBag.toBag}`),
      )
      await bagLink(page, Header.bag, 1).waitFor()

      // The cookie came back: a second tab has the same bag.
      const tab = await buyer.newPage()
      await tab.goto(`${shop.origin}${home}/bag`)
      const [line] = await linesOf(tab)
      for (const part of [name, colour, 'M', one])
        assert.ok(line.includes(part), `${language}: no "${part}" in ${line}`)
      const costs = async () => (await costsOf(tab)).map(([, cost]) => cost)
      assert.deepEqual(await costs(), [one, delivery, withDelivery])
      assert.deepEqual(await tab.getByRole('main').getByText(Bag.noCheckout).count(), 0)

      const more = tab.getByRole('button', { name: Bag.more })
      await more.click()
      await more.click()
      await bagLink(tab, Header.bag, 3).waitFor()
      assert.deepEqual(await costs(), [three, Bag.free, three])
      await tab.reload()
      await bagLink(tab, Header.bag, 3).waitFor()
      assert.deepEqual(await costs(), [three, Bag.free, three])

      await tab.getByRole('button', { name: Bag.takeOut }).click()
      await tab.getByRole('main').getByText(Bag.empty).waitFor()
      await bagLink(tab, Header.bag, 0).waitFor()
      await buyer.close()
    }
  })

  test('each country has its own bag. Where nobody can buy yet the bag says why, and it names the other one that is not empty', async () => {
    const { AddToBag, Bag, Header } = texts('fr')
    const buyer = await newBuyer()
    const page = await buyer.newPage()
    const main = page.getByRole('main')
    const footer = page.getByRole('contentinfo')
    const pieces = (count) => bagLink(page, Header.bag, count)
    await page.goto(`${shop.origin}/ziwi/tn/fr${product}`)
    await addToBag(page, 'M', AddToBag)
    await pieces(1).click()
    await main.getByRole('link', { name: Bag.toCheckout }).waitFor()
    assert.equal(await main.getByText(Bag.otherBags).count(), 0)

    await footer.getByRole('link', { name: 'France · Français' }).click()
    await page.waitForURL(/\/ziwi\/fr\/fr\/bag$/)
    await main.getByText(Bag.empty).waitFor()
    await main.getByText(Bag.otherBags).waitFor()
    await pieces(0).waitFor()

    await page.goto(`${shop.origin}/ziwi/fr/fr${product}`)
    await addToBag(page, 'L', AddToBag)
    await pieces(1).click()
    const [line, ...others] = await linesOf(page)
    assert.deepEqual([line.includes('64,00 €'), others], [true, []])
    // Nobody has said what a delivery costs there, so there is no total either.
    const [first, second, ...more] = await costsOf(page)
    assert.deepEqual([first[1], second, more], ['64,00 €', [Bag.delivery, Bag.notKnown], []])
    for (const reason of [Bag.noCheckout, Bag['no-delivery'], Bag['no-way-to-pay']])
      await main.getByText(reason).waitFor()

    // The way back leads to the bag that was left, and nothing of it is lost.
    await main.getByRole('link', { name: 'Tunisie · Français' }).click()
    await page.waitForURL(/\/ziwi\/tn\/fr\/bag$/)
    await pieces(1).waitFor()
    assert.ok((await linesOf(page))[0].includes('177,000 DT'))
    await buyer.close()
  })

  test('a page that is kept for everybody never holds somebody’s bag, and neither does the page of the bag', async () => {
    const { colour } = await (
      await fetch(`${api.origin}/api/shop/ziwi/products/merino-crew-neck-${word}-navy?country=gb&language=en`)
    ).json()
    const added = await fetch(`${shop.origin}/api/shop/ziwi/bag/lines?country=gb&language=en`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: colour.variants[1].code, pieces: 7 }),
    })
    assert.equal((await added.json()).pieces, 7)
    const cookie = added.headers.get('set-cookie').split(';')[0]

    const open = async (path) => {
      const response = await fetch(`${shop.origin}/ziwi/gb/en${path}`, { headers: { cookie } })
      return { headers: response.headers, html: await response.text() }
    }
    await open(product)
    const kept = await open(product)
    assert.equal(kept.headers.get('x-nextjs-cache'), 'HIT')
    const bag = await open('/bag')
    assert.match(bag.headers.get('cache-control'), /\bno-store\b/)
    assert.match(bag.html, /<meta name="robots" content="noindex"\/>/)
    assert.ok(!bag.html.includes('Merino'), 'the page of the bag comes with what is in it')
    for (const { html } of [kept, bag]) {
      const link = html.match(/<a[^>]* href="\/ziwi\/gb\/en\/bag"[^>]*>(.*?)<\/a>/s)?.[1] ?? assert.fail('no link')
      assert.equal(asRead(link.replaceAll(/<[^>]*>/g, ' ')), 'Bag')
    }
  })
})
