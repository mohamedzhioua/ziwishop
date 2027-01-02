// What the tests of the bag do in a page and with the settings of a country, in one place.

const CURRENCY = { tn: 'TND', fr: 'EUR', gb: 'GBP' }

/**
 * Staff say what a country asks for a delivery and a return, in its smallest coin. A database of a test begins without it.
 * Gives the version, which the next save for this country sends back.
 */
export async function setCountry(api, country, { delivery, freeFrom, returnDays = 30, returnFee = 0, version = null }) {
  const cost = (amount) => ({ amount, currency: CURRENCY[country] })
  const response = await fetch(`${api.origin}/api/admin/ziwi/countries/${country}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      version,
      delivery: cost(delivery),
      freeFrom: freeFrom === null ? null : cost(freeFrom),
      returnDays,
      returnFee: cost(returnFee),
    }),
  })
  if (!response.ok) throw new Error(`nothing was set for ${country}: ${await response.text()}`)
  return (await response.json()).version
}

/** What a person reads: without the invisible signs for the direction, and with one kind of space. */
export const asRead = (text) =>
  text
    .replaceAll(/[\u200e\u200f\u2066-\u2069]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()

/** The way to the bag in the header, once it says so many pieces. */
export const bagLink = (page, name, count) =>
  page.getByRole('banner').getByRole('link', { name: `${name} (${count})`, exact: true })

/** Chooses a size on the page of a product and puts it into the bag. `texts` are those of `AddToBag`. */
export async function addToBag(page, size, { add }) {
  await page.getByRole('radiogroup').getByText(size, { exact: true }).click()
  await page.getByRole('button', { name: add }).click()
}

/** The page of the bag. After a click the page before it still stands for a moment, and that one has lists and costs of its own. */
const inBag = (page) => page.locator('main:has(h1#bag)')

/** What each line of the bag says. */
export async function linesOf(page) {
  const lines = inBag(page).getByRole('list').first().getByRole('listitem')
  await lines.first().waitFor()
  return (await lines.allInnerTexts()).map(asRead)
}

/** The costs under the bag, each with what stands beside it. */
export async function costsOf(page) {
  const costs = inBag(page).locator('dl > div')
  await costs.first().waitFor()
  return await Promise.all(
    (await costs.all()).map(async (cost) => [
      asRead(await cost.locator('dt').innerText()),
      asRead(await cost.locator('dd').innerText()),
    ]),
  )
}

/** The card of a product in a list. */
export const cardOf = (page, name) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 2, name }) })

/** What a card says of each of its sizes. */
export const sizesOf = async (card) => (await card.getByRole('listitem').allInnerTexts()).map(asRead)

/** A second single click of a finger, as soon as the first one is answered: when the number in the header changes. */
export const clicksAgain = (page, selector) =>
  page.locator('html').evaluate(({ ownerDocument }, selector) => {
    const view = ownerDocument.defaultView
    const link = [...ownerDocument.querySelectorAll('header a')].at(-1)
    const watcher = new view.MutationObserver(() => {
      watcher.disconnect()
      view.setTimeout(() => {
        const click = new view.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
        ownerDocument.querySelector(selector).dispatchEvent(click)
      }, 100)
    })
    watcher.observe(link, { subtree: true, childList: true, characterData: true })
  }, selector)
