// What the tests of the checkout do in a page, in one place.
import assert from 'node:assert/strict'

import { asRead } from './bag.mjs'

/** Nobody is called so, no number begins with 00 in Tunisia, and `example.com` belongs to nobody. */
export const BUYER = {
  email: 'amal@example.com',
  phone: '+216 00 000 000',
  name: 'Amal Exemple',
  addressLine1: '12 rue Exemple',
  addressLine2: 'Porte Exemple',
  town: 'Exempleville',
}

/** A field by its label. `texts` are those of `Checkout`. */
export const fieldOf = (page, texts, name) => page.getByLabel(texts[name], { exact: true })

export async function typeIn(page, texts, typed = BUYER) {
  for (const [name, value] of Object.entries(typed)) await fieldOf(page, texts, name).fill(value)
}

/** Each cost of the checkout. The page of the bag has costs too, and stays until the next one is there: it is not read. */
export async function costsAtCheckout(page) {
  const costs = page.locator('main:has(h1#checkout) dl > div dd')
  await costs.first().waitFor()
  return (await costs.allInnerTexts()).map(asRead)
}

/** What stands in each of these fields. */
export const typedIn = async (page, texts, names = Object.keys(BUYER)) =>
  Object.fromEntries(
    await Promise.all(names.map(async (name) => [name, await fieldOf(page, texts, name).inputValue()])),
  )

/** What a screen reader says of a field beside its label. */
export const saidOf = (page, texts, name) =>
  fieldOf(page, texts, name).evaluate((field) =>
    (field.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => field.ownerDocument.getElementById(id)?.textContent)
      .filter(Boolean),
  )

/** The number on the page after a purchase. `texts` are those of `Ordered`. */
export async function numberOn(page, { number }) {
  const shown = page.getByRole('main').locator(`p:has-text("${number}") + p bdi`)
  await shown.waitFor()
  const text = await shown.innerText()
  assert.match(text, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/)
  return text
}

/** Fails unless `condition` is true in the database of this API. */
export const isTrue = (api, condition) =>
  api.run(`DO $check$ BEGIN ASSERT (${condition}), $what$not so: ${condition}$what$; END $check$`)

/**
 * Somebody buys these pieces of the product with this word, with a browser of their own and without a page. Gives back what the shop
 * answers: the number, the lines and the total. `typed` says what is another one than in `BUYER`.
 */
export async function buyWithoutPage(browser, shop, { word, pieces, language = 'en', typed = {} }) {
  const buyer = await browser.newContext()
  const ask = async (method, address, data) => {
    const url = `${shop.origin}/api/shop/ziwi/${address}?country=tn&language=${language}`
    const answer = await buyer.request.fetch(url, { method, data })
    assert.equal(answer.status(), 200, `${address}: ${await answer.text()}`)
    return answer.json()
  }
  const { variants } = (await ask('GET', `products/merino-crew-neck-${word}-navy`)).colour
  for (const [size, count] of Object.entries(pieces))
    await ask('POST', 'bag/lines', { code: variants.find((one) => one.size === size).code, pieces: count })
  const { key, seen } = await ask('PUT', 'bag/checkout')
  const order = await ask('POST', 'orders', { key, seen, wayToPay: 'cash', ...BUYER, postcode: null, ...typed })
  await buyer.close()
  return order
}
