// The way of step 2, as people go it: staff write a product in the built admin, buyers open the built shop, both in a real
// browser. The built API answers both, on a database of its own. No answer of it is written by hand here.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { startApi } from '../../api/test/support/running-api.mjs'
import { startAdmin } from './admin.mjs'
import { openBrowser } from './browser.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const photograph = readFileSync(new URL('../public/sample/hero.jpg', import.meta.url))
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))

// The API answers only the web pages that it knows by their address, so the admin comes first.
const admin = await startAdmin()
const api = await startApi({ CORS_ORIGINS: admin.origin })

describe('step 2 in a real browser', { skip: api === null && 'no database answers' }, () => {
  let browser
  let shop
  let staff
  let buyer
  before(async () => {
    browser = await openBrowser()
    shop = await startShop({ API_URL: api.origin })
    staff = await browser.newContext({ locale: 'en' })
    buyer = await browser.newContext()
    for (const person of [staff, buyer]) person.setDefaultTimeout(60_000) // the whole check may keep the computer busy

    // The admin asks the API at the address that its build wrote down. Here every question goes to the API of this test.
    await staff.route(
      ({ origin }) => origin !== admin.origin,
      (route) => {
        const { pathname, search } = new URL(route.request().url())
        return route.continue({ url: `${api.origin}${pathname}${search}` })
      },
    )
  })
  after(async () => {
    await browser?.close()
    shop?.stop()
    admin.stop()
    await api.close()
  })

  test('a product that staff type in the admin stands in its list, and keeps its colour, its size, code, price, pictures and pieces', async () => {
    const name = `Kaftan ${word}`
    const page = await staff.newPage()

    await page.goto(admin.origin)
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Products' }).click()
    await page.getByRole('link', { name: 'Add a product' }).click()
    await page.getByRole('group', { name: 'Name' }).getByRole('textbox', { name: 'English' }).fill(name)
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('heading', { level: 1, name }).waitFor()
    await page.getByRole('main').getByRole('link', { name: 'Products' }).click()

    await page.getByRole('table', { name: 'Products' }).getByRole('link', { name }).click()
    await page.getByRole('button', { name: 'Add a colour' }).click()
    const colour = page.getByRole('group', { name: 'Colour 1' }).getByRole('textbox', { name: 'English' })
    await colour.fill('Navy')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    assert.equal(await colour.inputValue(), 'Navy')

    // No size is in the list yet. The product stays open while staff add one.
    const opened = staff.waitForEvent('page')
    await page.getByRole('link', { name: 'Add a size to the list (new tab)' }).click()
    const sizes = await opened
    await sizes.getByRole('button', { name: 'Add a size' }).click()
    await sizes.getByRole('textbox', { name: 'Size 1' }).fill('M')
    await sizes.getByRole('button', { name: 'Save' }).click()
    await sizes.getByText('Saved.').waitFor()
    await sizes.close()

    await page.reload()
    await page.getByRole('checkbox', { name: 'M' }).check()
    const fields = ['Code M', 'Price (TND) M', 'Price (EUR) M', 'Price (GBP) M'].map((name) =>
      page.getByRole('textbox', { name }),
    )
    for (const [at, typed] of [`kft-${word}`, '199,5', '59,90', '52'].entries()) await fields[at].fill(typed)
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    assert.deepEqual(await Promise.all(fields.map((field) => field.inputValue())), [
      `KFT-${word.toUpperCase()}`,
      '199.500',
      '59.90',
      '52.00',
    ])

    const price = fields[2]
    // Two photographs at once. What is typed meanwhile goes with the next save, and so does their order.
    const pictures = page.getByRole('group', { name: 'Pictures' })
    const files = ['front.jpg', 'back.jpg'].map((name) => ({ name, mimeType: 'image/jpeg', buffer: photograph }))
    await pictures.getByLabel('Add pictures').setInputFiles(files)
    await price.fill('69,90')
    await pictures.getByText('Added: 2 of 2.').waitFor()
    const shown = () =>
      pictures.getByRole('img').evaluateAll((all) =>
        Promise.all(
          all.map(async (image) => {
            await image.decode()
            return { src: image.src, naturalWidth: image.naturalWidth }
          }),
        ),
      )
    const [first, second] = await shown()
    await pictures.getByRole('button', { name: 'Move picture 2 forward' }).click()
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    await pictures.getByRole('img').nth(1).scrollIntoViewIfNeeded()
    // The smallest file of each, in the order that staff chose.
    const [small, other] = [second, first].map(({ src }) => ({ src, naturalWidth: 400 }))
    assert.deepEqual([await shown(), await price.inputValue()], [[small, other], '69.90'])

    await pictures.getByRole('button', { name: 'Take picture 1 away' }).click()
    const question = page.getByRole('alertdialog', { name: 'Take this picture away for good?' })
    // The keyboard is on the safe answer.
    assert.equal(await question.locator('button:focus').innerText(), 'Keep the picture')
    await question.getByRole('button', { name: 'Take it away' }).click()
    await question.waitFor({ state: 'detached' })
    assert.deepEqual(await shown(), [other])
    await pictures.locator('input[type=file]:focus').waitFor()

    await page.getByRole('link', { name: 'Stock' }).click()
    const stock = page.getByRole('region', { name: 'Stock' })
    await stock.getByRole('radio', { name: 'Received' }).check()
    await stock.getByRole('textbox', { name: 'Received Navy M' }).fill('12')
    // A double click brings the delivery in once.
    await stock.getByRole('button', { name: 'Save' }).dblclick()
    await stock.getByText('Saved.').waitFor()
    await page.reload()
    await stock.getByRole('row', { name: 'M 12' }).waitFor()

    await stock.getByRole('button', { name: 'History Navy M' }).click()
    const history = page.getByRole('dialog', { name: 'History Navy M' })
    await history.getByText('Page 1 of 1').waitFor()
    const [, ...lines] = await history.getByRole('row').all()
    const [day, ...line] = await lines[0].getByRole('cell').allInnerTexts()
    assert.deepEqual([lines.length, ...line], [1, 'Received', '+12', '12'])
    assert.ok(Math.abs(Date.now() - Date.parse(day)) < 10 * 60_000, day)
    await page.keyboard.press('Escape')
    await history.waitFor({ state: 'detached' })
    // The keyboard is on its button again.
    assert.equal(await stock.locator('button:focus').innerText(), 'History')
  })

  test('a product opens in the shop with its picture once staff show it. One that they hide before anybody opened it is "not found"', async () => {
    const [name, hiddenName] = [`Kaftan ${word}`, `Kaftan قفطان ${word}`]
    await api.fill('second', word)
    const page = await staff.newPage()
    const products = page.getByRole('table', { name: 'Products' })
    const ofProduct = (name) => products.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })
    const visitor = await buyer.newPage()

    await page.goto(`${admin.origin}/products`)
    await ofProduct(name).getByText('Not shown yet').waitFor()
    await products.getByRole('link', { name, exact: true }).click()
    // Its colour has the picture that staff kept in the test before. In the shop it lies at the same id.
    const kept = await page.getByRole('group', { name: 'Pictures' }).getByRole('img').getAttribute('src')
    const [pictureOfNavy] = /\/pictures\/[^/]+\//.exec(kept)
    await page.getByRole('button', { name: 'Show in the shop' }).click()
    await page.getByText('Shown. It can take a few minutes until everybody sees it.').waitFor()
    await page.getByRole('main').getByRole('link', { name: 'Products' }).click()
    await ofProduct(name).getByText('In the shop').waitFor()

    await products.getByRole('link', { name: hiddenName, exact: true }).click()
    await page.getByRole('button', { name: 'Hide' }).click()
    await page.getByText('Hidden. It can take a few minutes until it is gone from the shop.').waitFor()

    // What staff typed in three currencies stands in the shop of each country, in its own.
    for (const [home, price] of [
      ['tn/ar', '199,500 د.ت.'],
      ['fr/fr', '69,90 €'],
      ['gb/en', '£52.00'],
    ]) {
      await visitor.goto(`${shop.origin}/${home}/products/kaftan-${word}-navy`)
      await visitor.getByRole('heading', { level: 1, name }).waitFor()
      await visitor.getByRole('radio', { name: 'M', exact: true }).waitFor()
      assert.equal(await priceOn(visitor), price, home)
      const picture = visitor.getByRole('main').getByRole('img', { name: `Kaftan ${word} – Navy` })
      const file = await picture.evaluate(async (image) => {
        await image.decode()
        return new URL(image.currentSrc).pathname
      })
      assert.ok(file.startsWith(`/api/shop${pictureOfNavy}`), file)
    }
    const { NotFound } = texts('ar')
    const gone = await visitor.goto(`${shop.origin}/fr/ar/products/kaftan-قفطان-${word}-white`)
    assert.equal(gone.status(), 404)
    assert.deepEqual(await read(visitor, NotFound.heading), [NotFound.heading, NotFound.text, NotFound.home])
  })

  test('staff write a size guide and choose it for a product. On a phone it opens in its place, and only its table moves sideways', async () => {
    const [name, guide] = [`Kaftan ${word}`, `Kaftans ${word}`]
    const measures = ['Chest circumference', 'Waist circumference', 'Hem circumference', 'Sleeve length']
    const page = await staff.newPage()
    const saved = page.getByText('Saved.')

    await page.goto(`${admin.origin}/content`)
    await page.getByRole('link', { name: 'Size guides' }).click()
    await page.getByRole('link', { name: 'Add a size guide' }).click()
    await page.getByRole('group', { name: 'Name' }).getByRole('textbox', { name: 'English' }).fill(guide)
    for (const [at, measure] of measures.entries()) {
      await page.getByRole('button', { name: 'Add a measure' }).click()
      // The keyboard is in the name of the new measure.
      await page.keyboard.type(measure)
      if (at === 0) await page.getByRole('checkbox', { name: 'M' }).check()
      await page.getByRole('textbox', { name: `M ${measure}` }).fill(`${50 + at},5`)
    }
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('heading', { level: 1, name: guide }).waitFor()
    await page.reload()
    const kept = measures.map((measure) => page.getByRole('textbox', { name: `M ${measure}` }).inputValue())
    assert.deepEqual(await Promise.all(kept), ['50.5', '51.5', '52.5', '53.5'])

    await page.goto(`${admin.origin}/products`)
    await page.getByRole('table', { name: 'Products' }).getByRole('link', { name, exact: true }).click()
    await page.getByRole('combobox', { name: 'Size guide' }).selectOption(guide)
    await page.getByRole('button', { name: 'Save' }).click()
    await saved.waitFor()

    // Without a script, too: the browser itself opens the guide.
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false })
    phone.setDefaultTimeout(60_000)
    const visitor = await phone.newPage()
    await visitor.goto(`${shop.origin}/fr/en/products/kaftan-${word}-navy`)
    const table = visitor.getByRole('table', { name: guide })
    assert.equal(await table.isVisible(), false)
    await visitor.locator('summary').filter({ hasText: 'Size guide' }).click()
    await table.waitFor()
    assert.deepEqual(await table.getByRole('columnheader').allTextContents(), ['Size', ...measures])
    assert.deepEqual(await table.getByRole('rowheader').allTextContents(), ['M'])
    const area = visitor.getByRole('group', { name: 'Size guide', exact: true })
    const overflow = (element) => element.scrollWidth - element.clientWidth
    assert.ok((await area.evaluate(overflow)) > 0, 'the table fits, so this proves nothing')
    assert.equal(await visitor.locator('html').evaluate(overflow), 0)
    await phone.close()
  })

  test('a size with fewer pieces than its low level is on the list of low stock, which leads to where its pieces are typed', async () => {
    const page = await staff.newPage()
    const main = page.getByRole('main')
    const name = `Kaftan ${word}`
    await page.goto(`${admin.origin}/products`)
    await main.getByRole('link', { name: 'Low stock' }).click()
    await page.getByText('Nothing is low at the moment.').waitFor()

    await main.getByRole('link', { name: 'Products' }).click()
    await main.getByRole('link', { name, exact: true }).click()
    const lowLevels = page.getByRole('region', { name: 'Low level' })
    await lowLevels.getByRole('textbox', { name: 'Low level Navy M' }).fill('13')
    await lowLevels.getByRole('button', { name: 'Save' }).click()
    await lowLevels.getByText('Saved.').waitFor()

    // The product that is hidden has no pieces at all, and is not there.
    await main.getByRole('link', { name: 'Products' }).click()
    await main.getByRole('link', { name: 'Low stock' }).click()
    const low = page.getByRole('table', { name: 'Low stock' })
    await low.getByRole('link', { name, exact: true }).waitFor()
    const [, ...lines] = await low.getByRole('row').all()
    const cells = await lines[0].getByRole('cell').allInnerTexts()
    assert.deepEqual([lines.length, ...cells], [1, 'M', `KFT-${word.toUpperCase()}`, '12', '13'])

    await low.getByRole('link', { name, exact: true }).click()
    await page.locator('h2:focus', { hasText: 'Stock' }).waitFor()
  })

  test('a sold-out size cannot be chosen, and any other one shows its price', async () => {
    await api.fill('first', `sizes-${word}`)
    const page = await staff.newPage()
    await page.goto(`${admin.origin}/products`)
    await page.getByRole('link', { name: `Merino crew-neck sizes-${word}`, exact: true }).click()
    const stock = page.getByRole('region', { name: 'Stock' })
    await stock.getByRole('radio', { name: 'Counted' }).check()
    await stock.getByRole('textbox', { name: 'Counted Navy S' }).fill('0')
    await stock.getByRole('button', { name: 'Save' }).click()
    await stock.getByText('Saved.').waitFor()

    const visitor = await buyer.newPage()
    const navy = `${shop.origin}/gb/en/products/merino-crew-neck-sizes-${word}-navy`
    await visitor.goto(navy)
    // A finger meets the letter, which stands over the radio button.
    const letter = (page, name) => page.getByRole('main').getByText(name, { exact: true })
    const chosen = () =>
      visitor.getByRole('radio', { checked: true }).evaluateAll((all) => all.map(({ value }) => value))
    assert.equal(await priceOn(visitor), 'From £49.00')
    assert.equal(await visitor.getByRole('radio', { name: /^S £49\.00.* Sold out$/ }).isDisabled(), true)
    assert.equal(
      await letter(visitor, 'S').evaluate(
        (element) => element.ownerDocument.defaultView.getComputedStyle(element).textDecorationLine,
      ),
      'line-through',
    )

    await letter(visitor, 'S').click({ force: true })
    assert.deepEqual([await chosen(), await priceOn(visitor)], [[], 'From £49.00'])
    await letter(visitor, 'L').click()
    assert.deepEqual(
      [await chosen(), await priceOn(visitor)],
      [[`MERINO-NAVY-L-SIZES-${word.toUpperCase()}`], '£54.00'],
    )
    // The keyboard goes round from the last size to the first one that can be bought.
    await visitor.keyboard.press('ArrowRight')
    assert.deepEqual(
      [await chosen(), await priceOn(visitor)],
      [[`MERINO-NAVY-M-SIZES-${word.toUpperCase()}`], '£49.00'],
    )
    // The other colour begins without a choice.
    await visitor.getByRole('main').getByRole('link', { name: 'Sand' }).click()
    await visitor.waitForURL(/-sand$/)
    assert.deepEqual([await chosen(), await priceOn(visitor)], [[], 'From £49.00'])

    // On a slow line a buyer can choose before the script is there. The price then follows when it comes.
    const early = await buyer.newPage()
    let arrive
    const arrived = new Promise((resolve) => (arrive = resolve))
    await early.route('**/*.js*', async (route) => {
      await arrived
      await route.continue()
    })
    await early.goto(navy, { waitUntil: 'commit' })
    await letter(early, 'L').click()
    assert.equal(await priceOn(early), 'From £49.00')
    arrive()
    await early.locator('h1 + p', { hasText: '£54.00' }).waitFor()
  })

  test('staff who press "back" are asked before typed work is lost, and Escape keeps it as if nothing had happened', async () => {
    const page = await staff.newPage()
    const address = `${admin.origin}/products/new`
    await page.goto(`${admin.origin}/products`)
    await page.getByRole('link', { name: 'Add a product' }).click()
    const name = page.getByRole('textbox', { name: 'English' }).first()
    await name.fill('Half')
    const question = page.getByRole('alertdialog', { name: 'your unsaved changes will be lost' })

    await page.goBack()
    await question.waitFor()
    await page.keyboard.press('Escape')
    await page.waitForURL(address)
    await question.waitFor({ state: 'detached' })
    // The keyboard is in the field again.
    await page.keyboard.type(' a name')
    assert.equal(await name.inputValue(), 'Half a name')

    // Whoever closes the tab is asked by the browser itself. This one stays too.
    const [ofBrowser] = await Promise.all([page.waitForEvent('dialog'), page.close({ runBeforeUnload: true })])
    assert.equal(ofBrowser.type(), 'beforeunload')
    await ofBrowser.dismiss()
    assert.equal(await name.inputValue(), 'Half a name')

    await page.goBack()
    await question.getByRole('button', { name: 'Leave without saving' }).click()
    await page.getByRole('heading', { level: 1, name: 'Products' }).waitFor()
    assert.equal(page.url(), `${admin.origin}/products`)
  })

  test('staff put a product into a category that they made under another one, and it stays there', async () => {
    const page = await staff.newPage()
    const menu = page.getByRole('navigation', { name: 'Main' })
    await page.goto(admin.origin)
    await menu.getByRole('link', { name: 'Content' }).click()
    await page.getByRole('link', { name: 'Categories' }).click()
    for (const { name, under } of [
      { name: 'Women', under: 'Nothing: at the top' },
      { name: 'Dresses', under: 'Women' },
    ]) {
      await page.getByRole('link', { name: 'Add a category' }).click()
      await page.getByRole('textbox', { name: 'English' }).fill(name)
      await page.getByRole('combobox', { name: 'Placed under' }).selectOption(under)
      await page.getByRole('button', { name: 'Save' }).click()
      await page.getByRole('heading', { level: 1, name }).waitFor()
      await page.getByRole('main').getByRole('link', { name: 'Categories' }).click()
    }

    await menu.getByRole('link', { name: 'Products' }).click()
    await page.getByRole('link', { name: `Kaftan ${word}`, exact: true }).click()
    const categories = page.getByRole('group', { name: 'Categories' })
    await categories.locator('summary', { hasText: 'Women' }).click()
    await categories.getByRole('checkbox', { name: 'Women › Dresses' }).check()
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    await categories.getByRole('listitem').waitFor()
    assert.equal(await categories.getByRole('listitem').innerText(), 'Women › Dresses')
  })

  test('the shop says "not found" in the language of the address', async () => {
    const page = await buyer.newPage()
    for (const language of ['ar', 'fr', 'en']) {
      const { NotFound } = texts(language)
      await page.goto(`${shop.origin}/fr/${language}/products/none-${word}`)

      assert.deepEqual(await read(page, NotFound.heading), [NotFound.heading, NotFound.text, NotFound.home])
      assert.equal(await page.title(), `${NotFound.title} | ZIWI`)
    }
  })

  test('the shop says that it cannot show a page while the API is down, and "Try again" opens it once the API is back', async () => {
    await api.fill('first', word)
    await api.stop()
    const opened = []
    for (const { language, name } of [
      { language: 'ar', name: 'كنزة ميرينو بياقة مستديرة' },
      { language: 'fr', name: 'Pull col rond en mérinos' },
      { language: 'en', name: 'Merino crew-neck' },
    ]) {
      const { Unavailable } = texts(language)
      const page = await buyer.newPage()
      await page.goto(`${shop.origin}/fr/${language}/products/merino-crew-neck-${word}-navy`)

      const words = [Unavailable.heading, Unavailable.text, Unavailable.tryAgain]
      assert.deepEqual(await read(page, Unavailable.heading), words)
      assert.equal(await page.title(), `${Unavailable.title} | ZIWI`)
      opened.push({ page, tryAgain: Unavailable.tryAgain, name: `${name} ${word}` })
    }

    await api.start()
    for (const { page, tryAgain, name } of opened) {
      await page.getByRole('button', { name: tryAgain }).click()
      await page.getByRole('heading', { level: 1, name }).waitFor()
    }
  })

  test('a buyer chooses the country at "/", and another one in the footer: each click is kept, and a link changes nothing', async () => {
    const person = await browser.newContext()
    person.setDefaultTimeout(60_000)
    const page = await person.newPage()
    /** The message of a click can arrive after the page that it opened. */
    const keeps = async (choice) => {
      for (let tries = 0; tries < 100; tries += 1) {
        const [cookie, ...others] = await person.cookies()
        assert.deepEqual(others, [])
        if (cookie?.value === choice) return cookie
        await sleep(100)
      }
      assert.fail(`"${choice}" is not kept`)
    }
    const product = `products/merino-crew-neck-${word}-navy`

    await page.goto(shop.origin)
    assert.deepEqual(await person.cookies(), [])
    await page.getByRole('link', { name: 'Tunisie · Français' }).click()
    await page.waitForURL(`${shop.origin}/tn/fr`)
    const { name, domain, path, sameSite, httpOnly, expires } = await keeps('fr-TN')
    assert.deepEqual([name, domain, path, sameSite, httpOnly], ['country', 'localhost', '/', 'Lax', true])
    const days = (expires - Date.now() / 1000) / 86_400
    assert.ok(days > 364 && days <= 365, `it is kept for ${days} days`)

    // Somebody sends them a link into another country. Then they type the bare address.
    await page.goto(`${shop.origin}/gb/en/${product}`)
    await page.getByRole('heading', { level: 1, name: `Merino crew-neck ${word}` }).waitFor()
    await page.goto(shop.origin)
    assert.equal(page.url(), `${shop.origin}/tn/fr`)

    // The footer leads from a product to the same one in another country.
    await page.goto(`${shop.origin}/gb/en/${product}`)
    await page.getByRole('contentinfo').getByRole('link', { name: 'France · Français' }).click()
    await page.waitForURL(`${shop.origin}/fr/fr/${product}`)
    await page.getByRole('heading', { level: 1, name: `Pull col rond en mérinos ${word}` }).waitFor()
    await keeps('fr-FR')
    await page.goto(shop.origin)
    assert.equal(page.url(), `${shop.origin}/fr/fr`)
  })
})

/** The price beside the name of a product, without the invisible signs for the direction. */
async function priceOn(page) {
  const price = await page.getByRole('main').locator('h1 + p').innerText()
  return price.replaceAll(/[\u200e\u200f]/g, '').replaceAll(/\s+/g, ' ')
}

/** What a person reads between the top and the foot of a page of the shop, line by line, once its title stands there. */
async function read(page, title) {
  await page.getByRole('heading', { level: 1, name: title }).waitFor()
  return (await page.getByRole('main').innerText()).split('\n').filter(Boolean)
}
