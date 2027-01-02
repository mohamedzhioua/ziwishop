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
const files = (...names) => names.map((name) => ({ name, mimeType: 'image/jpeg', buffer: photograph }))
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))

// What staff type for one product in the first test. The tests after it go on with that product.
const words = {
  en: {
    name: `Kaftan ${word}`,
    description: 'A long kaftan in a cotton and silk weave.',
    navy: 'Navy',
    sand: 'Sand',
    women: `Women ${word}`,
    dresses: 'Dresses',
    guide: `Kaftans ${word}`,
    measures: ['Chest circumference', 'Waist circumference', 'Hem circumference', 'Sleeve length'],
    care: 'Wash by hand.',
  },
  fr: {
    name: `Caftan ${word}`,
    description: 'Un long caftan tissé en coton et soie.',
    navy: 'Bleu marine',
    sand: 'Sable',
    women: `Femme ${word}`,
    dresses: 'Robes',
    guide: `Caftans ${word}`,
    measures: ['Tour de poitrine', 'Tour de taille', 'Tour du bas', 'Longueur de manche'],
    care: 'Laver à la main.',
  },
  ar: {
    name: `قفطان ${word}`,
    description: 'قفطان طويل من نسيج القطن والحرير.',
    navy: 'كحلي',
    sand: 'رملي',
    women: `نساء ${word}`,
    dresses: 'فساتين',
    guide: `قفاطين ${word}`,
    measures: ['محيط الصدر', 'محيط الخصر', 'محيط الأسفل', 'طول الكم'],
    care: 'يُغسل باليد.',
  },
}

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

  /** The page of the product that the first test made, as staff open it from the list. */
  const openKaftan = async (page) => {
    await page.goto(`${admin.origin}/ziwi/products`)
    await page.getByRole('table', { name: 'Products' }).getByRole('link', { name: words.en.name, exact: true }).click()
  }

  test('staff type a product with nothing but the admin, and a buyer finds it by the menu in each country, as it was typed', async () => {
    const page = await staff.newPage()
    const main = page.getByRole('main')
    const heading = (name) => page.getByRole('heading', { level: 1, name }).waitFor()
    const save = async () => {
      await page.getByRole('button', { name: 'Save' }).click()
      await page.getByText('Saved.').waitFor()
    }
    const ofProduct = () =>
      page.getByRole('table', { name: 'Products' }).getByRole('row').filter({ hasText: words.en.name })

    await page.goto(`${admin.origin}/ziwi`)
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Products' }).click()
    await main.getByRole('link', { name: 'Add a product' }).click()
    await write(page.getByRole('group', { name: 'Name' }), ({ name }) => name)
    await write(page.getByRole('group', { name: 'Description' }), ({ description }) => description)
    await page.getByRole('button', { name: 'Save' }).click()
    await heading(words.en.name)
    await main.getByRole('link', { name: 'Products' }).click()
    await ofProduct().getByText('Not shown yet').waitFor()
    await ofProduct().getByRole('link').click()

    const [navy, sand] = [1, 2].map((place) => page.getByRole('group', { name: `Colour ${place}` }))
    await page.getByRole('button', { name: 'Add a colour' }).click()
    await write(navy, ({ navy }) => navy)
    await page.getByRole('button', { name: 'Add a colour' }).click()
    await write(sand, ({ sand }) => sand)
    await save()

    // Nothing that a product chooses from is there yet. The links beside each choice lead to it, in a new tab.
    const inNewTab = async (link, act) => {
      const opened = staff.waitForEvent('page')
      await main.getByRole('link', { name: link }).first().click()
      const tab = await opened
      await act(tab, async (name) => {
        await tab.getByRole('button', { name: 'Save' }).click()
        await (name ? tab.getByRole('heading', { level: 1, name }) : tab.getByText('Saved.')).waitFor()
      })
      await tab.close()
    }
    await inNewTab('Add a size to the list (new tab)', async (tab, save) => {
      for (const size of ['S', 'M', 'L']) {
        await tab.getByRole('button', { name: 'Add a size' }).click()
        // The keyboard is in the new field.
        await tab.keyboard.type(size)
      }
      await save()
    })
    await inNewTab('Open the size guides (new tab)', async (tab, save) => {
      await tab.getByRole('link', { name: 'Add a size guide' }).click()
      await write(tab.getByRole('group', { name: 'Name' }), ({ guide }) => guide)
      for (const at of words.en.measures.keys()) {
        await tab.getByRole('button', { name: 'Add a measure' }).click()
        await write(tab.getByRole('group', { name: `Measure ${at + 1}` }), ({ measures }) => measures[at])
      }
      for (const [size, ...numbers] of [
        ['S', '100', '96', '120', '58'],
        ['M', '104,5', '100', '124', '59'],
        ['L', '109', '104', '128', '60'],
      ]) {
        await tab.getByRole('checkbox', { name: size }).check()
        for (const [at, number] of numbers.entries())
          await tab.getByRole('textbox', { name: `${size} ${words.en.measures[at]}` }).fill(number)
      }
      await save(words.en.guide)
    })
    await inNewTab('Open the categories (new tab)', async (tab, save) => {
      for (const { name, under } of [
        { name: 'women', under: 'Nothing: at the top' },
        { name: 'dresses', under: words.en.women },
      ]) {
        await tab.getByRole('link', { name: 'Add a category' }).click()
        await write(tab.getByRole('group', { name: 'Name' }), (texts) => texts[name])
        await tab.getByRole('combobox', { name: 'Placed under' }).selectOption(under)
        await save(words.en[name])
        await tab.getByRole('main').getByRole('link', { name: 'Categories' }).click()
      }
    })

    // Whoever comes back to the tab sees all of it at once. A page that nobody looks at does not notice that.
    await page.reload()
    const categories = page.getByRole('group', { name: 'Categories' })
    await categories.locator('summary', { hasText: words.en.women }).click()
    await categories.getByRole('checkbox', { name: `${words.en.women} › ${words.en.dresses}` }).check()

    const shown = {}
    for (const { colour, name, sizes } of [
      { colour: navy, name: 'navy', sizes: ['M', 'S', 'L'] },
      { colour: sand, name: 'sand', sizes: ['M', 'L'] },
    ]) {
      for (const size of sizes) {
        await colour.getByRole('checkbox', { name: size, exact: true }).check()
        await colour.getByRole('textbox', { name: `Code ${size}` }).fill(`kft-${name}-${size}-${word}`)
        // Every other size begins with the prices of the one beside it. Only the L of the first colour costs more.
        const prices = name === 'navy' ? { M: ['199,5', '59,90', '52'], L: ['209', '64,90', '57'] }[size] : undefined
        for (const [at, currency] of ['TND', 'EUR', 'GBP'].entries())
          if (prices) await colour.getByRole('textbox', { name: `Price (${currency}) ${size}` }).fill(prices[at])
      }
      await colour.getByRole('textbox', { name: 'Height in cm' }).fill('178')
      await colour.getByRole('combobox', { name: 'Wears size' }).selectOption('S')

      const pictures = colour.getByRole('group', { name: 'Pictures', exact: true })
      const asked = page.waitForEvent('filechooser')
      await pictures.getByLabel('Add pictures').click()
      await (await asked).setFiles(files('front.jpg', 'back.jpg'))
      await pictures.getByText('Added: 2 of 2.').waitFor()
      shown[name] = await picturesOf(pictures)
    }

    await page.getByRole('combobox', { name: 'Size guide' }).selectOption(words.en.guide)
    await page.getByRole('combobox', { name: 'Fit' }).selectOption('Relaxed')
    for (const { part, add, fibres } of [
      { part: 'Fabric', add: 'Add a fibre', fibres: { cotton: '70', silk: '30' } },
      { part: 'Main lining', add: 'Add a fibre of the lining', fibres: { viscose: '100' } },
    ]) {
      const group = page.getByRole('group', { name: part, exact: true })
      for (const [at, [fibre, percent]] of Object.entries(fibres).entries()) {
        await group.getByRole('button', { name: add }).click()
        await group.getByRole('combobox', { name: `Fibre ${at + 1}` }).selectOption(fibre)
        await group.getByRole('textbox', { name: `Share of fibre ${at + 1} in percent` }).fill(percent)
      }
    }
    await write(page.getByRole('group', { name: 'Care', exact: true }), ({ care }) => care)
    await page.getByRole('combobox', { name: 'Made in' }).selectOption('Tunisia')
    await save()

    await page.getByRole('link', { name: 'Stock' }).click()
    const stock = page.getByRole('region', { name: 'Stock' })
    await stock.getByRole('radio', { name: 'Received' }).check()
    // The S of the first colour did not come.
    for (const [size, pieces] of Object.entries({ 'Navy M': '12', 'Navy L': '5', 'Sand M': '4', 'Sand L': '3' }))
      await stock.getByRole('textbox', { name: `Received ${size}` }).fill(pieces)
    await stock.getByRole('button', { name: 'Save' }).click()
    await stock.getByText('Saved.').waitFor()

    await page.getByRole('button', { name: 'Show in the shop' }).click()
    await page.getByText('Shown. It can take a few minutes until everybody sees it.').waitFor()
    await main.getByRole('link', { name: 'Products' }).click()
    await ofProduct().getByText('In the shop').waitFor()

    // The home pages can be those of another test. For a buyer their minute would be over.
    for (const home of ['/ziwi/tn/ar', '/ziwi/fr/fr', '/ziwi/gb/en']) await shop.renew(home)
    const person = await browser.newContext()
    person.setDefaultTimeout(60_000)
    const visitor = await person.newPage()
    const product = visitor.getByRole('main')
    await visitor.goto(shop.origin)
    for (const { language, go, prices, facts, guide } of [
      {
        language: 'ar',
        go: 'تونس · العربية',
        prices: ['199,500 د.ت.', '209,000 د.ت.'],
        facts: [
          'القصة قصة مريحة',
          'العارض/ة الطول 178 سم، والمقاس في الصورة S.',
          'القماش 70% قطن، 30% حرير',
          'البطانة 100% فسكوز',
          'العناية يُغسل باليد.',
          'بلد الصنع تونس',
        ],
        guide: 'M 104,5 سم 100 سم 124 سم 59 سم',
      },
      {
        language: 'fr',
        go: 'France · Français',
        prices: ['59,90 €', '64,90 €'],
        facts: [
          'Coupe Coupe ample',
          'Mannequin Le mannequin mesure 178 cm et porte la taille S.',
          'Matière 70 % coton, 30 % soie',
          'Doublure 100 % viscose',
          'Entretien Laver à la main.',
          'Pays de fabrication Tunisie',
        ],
        guide: 'M 104,5 cm 100 cm 124 cm 59 cm',
      },
      {
        language: 'en',
        go: 'United Kingdom · English',
        prices: ['£52.00', '£57.00'],
        facts: [
          'Fit Relaxed fit',
          'Model The model is 178 cm tall and wears size S.',
          'Fabric 70% cotton, 30% silk',
          'Lining 100% viscose',
          'Care Wash by hand.',
          'Made in Tunisia',
        ],
        guide: 'M 104.5 cm 100 cm 124 cm 59 cm',
      },
    ]) {
      const { Header, List, Product } = texts(language)
      const typed = words[language]
      const [usual, large] = prices
      const from = Product.from.replace('{price}', usual)

      await visitor.getByRole('link', { name: go }).click()
      const menu = visitor.getByRole('navigation', { name: Header.menu })
      await menu.locator('summary', { hasText: typed.women }).click()
      if (language === 'en') {
        // This one looks at everything for women first.
        await menu.getByRole('link', { name: Header.all }).click()
        const groups = visitor.getByRole('navigation', { name: List.groups })
        await groups.getByRole('link', { name: typed.dresses }).click()
      } else await menu.getByRole('link', { name: typed.dresses }).click()
      await visitor.getByRole('heading', { level: 1, name: typed.dresses }).waitFor()
      const way = visitor.getByRole('navigation', { name: List.way })
      assert.equal(await way.getByRole('link').innerText(), typed.women)

      const card = product.getByRole('link', { name: typed.name })
      assert.deepEqual(await picturesOf(card), shown.navy.slice(0, 1))
      await card.click()
      await visitor.getByRole('heading', { level: 1, name: typed.name }).waitFor()
      await product.getByText(typed.description).waitFor()
      assert.equal(await priceOn(visitor), from)
      const sizes = product.getByRole('radiogroup', { name: Product.sizes }).locator('label')
      const buttons = [`S ${usual} ${Product.soldOut}`, `M ${usual}`, `L ${large}`]
      assert.deepEqual((await sizes.allInnerTexts()).map(asRead), buttons)
      assert.deepEqual((await product.locator('dl > div').allInnerTexts()).map(asRead), facts)
      await sizes.getByText('L', { exact: true }).click()
      assert.equal(await priceOn(visitor), large)

      await product.locator('summary', { hasText: Product.sizeGuide }).click()
      const table = product.getByRole('table', { name: typed.guide })
      const lines = (await table.getByRole('row').allInnerTexts()).map(asRead)
      assert.deepEqual([lines[0], lines[2]], [[Product.size, ...typed.measures].join(' '), guide])

      const pictures = product.getByRole('group', { name: Product.pictures })
      assert.deepEqual(await picturesOf(pictures), shown.navy)
      await pictures
        .getByRole('img', { name: `${typed.name} – ${typed.navy}` })
        .first()
        .waitFor()
      await product.getByRole('link', { name: typed.sand }).click()
      await pictures
        .getByRole('img', { name: `${typed.name} – ${typed.sand}` })
        .first()
        .waitFor()
      assert.deepEqual(await picturesOf(pictures), shown.sand)
      assert.deepEqual((await sizes.allInnerTexts()).map(asRead), [`M ${usual}`, `L ${large}`])

      // From the home page the way begins again, in another country.
      await visitor.getByRole('banner').getByRole('link', { name: 'ZIWI' }).click()
      await visitor.waitForURL(/\/[a-z]{2}\/[a-z]{2}$/)
    }
    await person.close()
  })

  test('staff sort the pictures of a colour while something is typed, and take one away after a question', async () => {
    const page = await staff.newPage()
    await openKaftan(page)
    const colour = page.getByRole('group', { name: 'Colour 1' })
    const pictures = colour.getByRole('group', { name: 'Pictures', exact: true })
    const price = colour.getByRole('textbox', { name: 'Price (EUR) M' })
    await pictures.getByRole('img').nth(1).waitFor()
    const [first, second] = await picturesOf(pictures)

    // What is typed while a picture is sent goes with the next save, and so does their order.
    await pictures.getByLabel('Add pictures').setInputFiles(files('side.jpg'))
    await price.fill('69,90')
    await pictures.getByText('Added: 1 of 1.').waitFor()
    const [, , third] = await picturesOf(pictures)
    await pictures.getByRole('button', { name: 'Move picture 2 forward' }).click()
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    // The line stands over the page, so what lies under it does not show through.
    const ground = await page
      .locator('.sticky', { hasText: 'Saved.' })
      .evaluate((bar) => bar.ownerDocument.defaultView.getComputedStyle(bar).backgroundColor)
    assert.notEqual(ground, 'rgba(0, 0, 0, 0)')
    await page.reload()
    await pictures.waitFor()
    assert.deepEqual([await picturesOf(pictures), await price.inputValue()], [[second, first, third], '69.90'])

    await pictures.getByRole('button', { name: 'Take picture 1 away' }).click()
    const question = page.getByRole('alertdialog', { name: 'Take this picture away for good?' })
    // The keyboard is on the safe answer.
    assert.equal(await question.locator('button:focus').innerText(), 'Keep the picture')
    await question.getByRole('button', { name: 'Take it away' }).click()
    await question.waitFor({ state: 'detached' })
    assert.deepEqual(await picturesOf(pictures), [first, third])
    await pictures.locator('input[type=file]:focus').waitFor()
  })

  test('a double click brings a delivery in once, and the history of the size says so', async () => {
    const page = await staff.newPage()
    await openKaftan(page)
    const stock = page.getByRole('region', { name: 'Stock' })
    await stock.getByRole('radio', { name: 'Received' }).check()
    await stock.getByRole('textbox', { name: 'Received Navy M' }).fill('3')
    await stock.getByRole('button', { name: 'Save' }).dblclick()
    await stock.getByText('Saved.').waitFor()
    await page.reload()
    await stock.getByRole('row', { name: 'M 15' }).waitFor()

    await stock.getByRole('button', { name: 'History Navy M' }).click()
    const history = page.getByRole('dialog', { name: 'History Navy M' })
    await history.getByText('Page 1 of 1').waitFor()
    const [, ...lines] = await history.getByRole('row').all()
    const [[day, ...last], [, ...before]] = await Promise.all(
      lines.map((line) => line.getByRole('cell').allInnerTexts()),
    )
    assert.deepEqual([lines.length, last, before], [2, ['Received', '+3', '15'], ['Received', '+12', '12']])
    assert.ok(Math.abs(Date.now() - Date.parse(day)) < 10 * 60_000, day)
    await page.keyboard.press('Escape')
    await history.waitFor({ state: 'detached' })
    // The keyboard is on its button again.
    assert.equal(await stock.locator('button:focus').innerText(), 'History')
  })

  test('a product that staff hide is "not found": at once where nobody has opened it, else once the minute is over', async () => {
    const name = `Kaftan قفطان ${word}`
    await api.fill('second', word)
    const opened = `/ziwi/gb/en/products/kaftan-قفطان-${word}-white`
    const statusOfOpened = async () => (await fetch(shop.origin + opened)).status
    assert.equal(await statusOfOpened(), 200)
    const page = await staff.newPage()
    await page.goto(`${admin.origin}/ziwi/products`)
    await page.getByRole('table', { name: 'Products' }).getByRole('link', { name, exact: true }).click()
    await page.getByRole('button', { name: 'Hide' }).click()
    await page.getByText('Hidden. It can take a few minutes until it is gone from the shop.').waitFor()

    const visitor = await buyer.newPage()
    const { NotFound } = texts('ar')
    const gone = await visitor.goto(`${shop.origin}/ziwi/fr/ar/products/kaftan-قفطان-${word}-white`)
    assert.equal(gone.status(), 404)
    assert.deepEqual(await read(visitor, NotFound.heading), [NotFound.heading, NotFound.text, NotFound.home])

    // This page is kept, so it shows the product until its minute is over (docs/adr/0027).
    assert.equal(await statusOfOpened(), 200)
    await shop.renew(opened)
    assert.equal(await statusOfOpened(), 404)
  })

  test('on a phone the size guide opens in its place, also without a script, and only its table moves sideways', async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false })
    phone.setDefaultTimeout(60_000)
    const visitor = await phone.newPage()
    await visitor.goto(`${shop.origin}/ziwi/fr/en/products/kaftan-${word}-navy`)
    const table = visitor.getByRole('table', { name: words.en.guide })
    assert.equal(await table.isVisible(), false)
    await visitor.locator('summary').filter({ hasText: 'Size guide' }).click()
    await table.waitFor()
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
    const low = page.getByRole('table', { name: 'Low stock' })
    /** What the list says of each size, once it has so many. */
    const listed = async (count) => {
      await low.getByRole('row').nth(count).waitFor()
      const [, ...lines] = await low.getByRole('row').all()
      return await Promise.all(lines.map((line) => line.getByRole('cell').allInnerTexts()))
    }
    // Each size begins with the level 2. The product that is hidden has no pieces at all, and is not there.
    const soldOut = ['S', `KFT-NAVY-S-${word.toUpperCase()}`, '0', '2']
    await page.goto(`${admin.origin}/ziwi/products`)
    await main.getByRole('link', { name: 'Low stock' }).click()
    assert.deepEqual(await listed(1), [soldOut])

    await low.getByRole('link', { name, exact: true }).click()
    await page.locator('h2:focus', { hasText: 'Stock' }).waitFor()
    const lowLevels = page.getByRole('region', { name: 'Low level' })
    await lowLevels.getByRole('textbox', { name: 'Low level Navy M' }).fill('16')
    await lowLevels.getByRole('button', { name: 'Save' }).click()
    await lowLevels.getByText('Saved.').waitFor()
    await main.getByRole('link', { name: 'Products' }).click()
    await main.getByRole('link', { name: 'Low stock' }).click()
    assert.deepEqual(await listed(2), [soldOut, ['M', `KFT-NAVY-M-${word.toUpperCase()}`, '15', '16']])
  })

  test('a sold-out size cannot be chosen, and any other one shows its price', async () => {
    const visitor = await buyer.newPage()
    const navy = `${shop.origin}/ziwi/gb/en/products/kaftan-${word}-navy`
    await visitor.goto(navy)
    // A finger meets the letter, which stands over the radio button.
    const letter = (page, name) => page.getByRole('radiogroup').getByText(name, { exact: true })
    const chosen = () =>
      visitor.getByRole('radio', { checked: true }).evaluateAll((all) => all.map(({ value }) => value))
    assert.equal(await priceOn(visitor), 'From £52.00')
    assert.equal(await visitor.getByRole('radio', { name: /^S £52\.00.* Sold out$/ }).isDisabled(), true)
    assert.equal(
      await letter(visitor, 'S').evaluate(
        (element) => element.ownerDocument.defaultView.getComputedStyle(element).textDecorationLine,
      ),
      'line-through',
    )

    await letter(visitor, 'S').click({ force: true })
    assert.deepEqual([await chosen(), await priceOn(visitor)], [[], 'From £52.00'])
    await letter(visitor, 'L').click()
    assert.deepEqual([await chosen(), await priceOn(visitor)], [[`KFT-NAVY-L-${word.toUpperCase()}`], '£57.00'])
    // The keyboard goes round from the last size to the first one that can be bought.
    await visitor.keyboard.press('ArrowRight')
    assert.deepEqual([await chosen(), await priceOn(visitor)], [[`KFT-NAVY-M-${word.toUpperCase()}`], '£52.00'])
    // The other colour begins without a choice.
    await visitor.getByRole('main').getByRole('link', { name: 'Sand' }).click()
    await visitor.waitForURL(/-sand$/)
    assert.deepEqual([await chosen(), await priceOn(visitor)], [[], 'From £52.00'])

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
    assert.equal(await priceOn(early), 'From £52.00')
    arrive()
    await early.locator('h1 + p', { hasText: '£57.00' }).waitFor()
  })

  test('staff who press "back" are asked before typed work is lost, and Escape keeps it as if nothing had happened', async () => {
    const page = await staff.newPage()
    const address = `${admin.origin}/ziwi/products/new`
    await page.goto(`${admin.origin}/ziwi/products`)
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
    assert.equal(page.url(), `${admin.origin}/ziwi/products`)
  })

  test('the menu closes when a buyer is done with it, and leads on with the keyboard and without a script', async () => {
    await shop.renew('/ziwi/gb/en')
    const page = await buyer.newPage()
    await page.goto(`${shop.origin}/ziwi/gb/en`)
    const menu = page.getByRole('navigation', { name: 'Main menu' })
    const women = menu.locator('summary', { hasText: `Women ${word}` })
    const dresses = menu.getByRole('link', { name: 'Dresses' })
    await women.click()
    await dresses.click()
    await page.getByRole('heading', { level: 1, name: 'Dresses' }).waitFor()
    // The frame stays while the page changes, so the menu closes itself. It marks the page that is open now.
    await dresses.waitFor({ state: 'hidden' })
    await women.click()
    assert.equal(await dresses.getAttribute('aria-current'), 'page')
    // A click beside it closes it, and so does the Escape key. Then the keyboard is back on the entry.
    await page.getByRole('heading', { level: 1 }).click()
    await dresses.waitFor({ state: 'hidden' })
    await women.press('Enter')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    assert.equal(await dresses.evaluate((link) => link.matches(':focus')), true)
    await page.keyboard.press('Escape')
    await dresses.waitFor({ state: 'hidden' })
    assert.equal(await women.evaluate((entry) => entry.matches(':focus')), true)
    // Whoever goes on past its last entry leaves it closed behind.
    await women.press('Enter')
    for (let entries = 0; entries < 3; entries += 1) await page.keyboard.press('Tab')
    await dresses.waitFor({ state: 'hidden' })

    const plain = await browser.newContext({ javaScriptEnabled: false })
    plain.setDefaultTimeout(60_000)
    const without = await plain.newPage()
    await without.goto(`${shop.origin}/ziwi/gb/en`)
    const plainMenu = without.getByRole('navigation', { name: 'Main menu' })
    await plainMenu.locator('summary', { hasText: `Women ${word}` }).click()
    await plainMenu.getByRole('link', { name: 'Dresses' }).click()
    await without.getByRole('heading', { level: 1, name: 'Dresses' }).waitFor()
  })

  test('staff make two collections and put the product into both. The shop opens each at the address that the admin shows', async () => {
    const page = await staff.newPage()
    const menu = page.getByRole('navigation', { name: 'Main' })
    const main = page.getByRole('main')
    const addresses = []
    await page.goto(`${admin.origin}/ziwi`)
    await menu.getByRole('link', { name: 'Content' }).click()
    await main.getByRole('link', { name: 'Collections' }).click()
    for (const name of [`Summer ${word}`, `Gifts ${word}`]) {
      await main.getByRole('link', { name: 'Add a collection' }).click()
      await page.getByRole('textbox', { name: 'English' }).fill(name)
      await page.getByRole('button', { name: 'Save' }).click()
      await page.getByRole('heading', { level: 1, name }).waitFor()
      addresses.push(await page.getByRole('region', { name: 'Address in the shop' }).locator('bdi').innerText())
      await main.getByRole('link', { name: 'Collections' }).click()
    }
    assert.deepEqual(addresses, [`/collections/summer-${word}`, `/collections/gifts-${word}`])

    await menu.getByRole('link', { name: 'Products' }).click()
    await page.getByRole('link', { name: `Kaftan ${word}`, exact: true }).click()
    const collections = page.getByRole('group', { name: 'Collections' })
    for (const name of [`Summer ${word}`, `Gifts ${word}`]) await collections.getByRole('checkbox', { name }).check()
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    await collections.waitFor()
    assert.equal(await collections.getByRole('checkbox', { checked: true }).count(), 2)

    const visitor = await buyer.newPage()
    for (const address of addresses) {
      await visitor.goto(`${shop.origin}/ziwi/tn/ar${address}`)
      await visitor.getByRole('main').getByRole('link', { name: words.ar.name }).click()
      await visitor.waitForURL(`${shop.origin}/ziwi/tn/ar/products/kaftan-${word}-navy`)
    }
  })

  test('staff write the bar on top for one country, and its longest text stands on two lines of a phone', async () => {
    const text = 'Promotions jusqu’au 31 janvier à minuit. Échanges toujours gratuits en France métropolitaine. Merci.'
    const page = await staff.newPage()
    await page.goto(`${admin.origin}/ziwi/content`)
    await page.getByRole('link', { name: 'Announcement bar' }).click()
    const field = page.getByRole('group', { name: 'France' }).getByRole('textbox', { name: 'Français' })
    await field.fill(text)
    await page.getByText('0 characters left', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    assert.equal(await field.inputValue(), text)

    for (const home of ['/ziwi/fr/fr', '/ziwi/tn/fr']) await shop.renew(home)
    const visitor = await buyer.newPage()
    await visitor.setViewportSize({ width: 390, height: 844 })
    await visitor.goto(`${shop.origin}/ziwi/fr/fr`)
    const lines = await visitor.getByText(text).evaluate(async (bar) => {
      await bar.ownerDocument.fonts.ready
      const words = bar.ownerDocument.createRange()
      words.selectNodeContents(bar)
      return new Set([...words.getClientRects()].map(({ top }) => top)).size
    })
    assert.equal(lines, 2)
    await visitor.goto(`${shop.origin}/ziwi/tn/fr`)
    await visitor.getByRole('banner').waitFor()
    assert.equal(await visitor.getByText(text).count(), 0)
  })

  test('the shop says "not found" in the language of the address', async () => {
    const page = await buyer.newPage()
    for (const language of ['ar', 'fr', 'en']) {
      const { NotFound } = texts(language)
      await page.goto(`${shop.origin}/ziwi/fr/${language}/products/none-${word}`)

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
      await page.goto(`${shop.origin}/ziwi/fr/${language}/products/merino-crew-neck-${word}-navy`)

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
    await page.waitForURL(`${shop.origin}/ziwi/tn/fr`)
    const { name, domain, path, sameSite, httpOnly, expires } = await keeps('fr-TN')
    assert.deepEqual([name, domain, path, sameSite, httpOnly], ['country', 'localhost', '/ziwi', 'Lax', true])
    const days = (expires - Date.now() / 1000) / 86_400
    assert.ok(days > 364 && days <= 365, `it is kept for ${days} days`)

    // Somebody sends them a link into another country. Then they type the bare address.
    await page.goto(`${shop.origin}/ziwi/gb/en/${product}`)
    await page.getByRole('heading', { level: 1, name: `Merino crew-neck ${word}` }).waitFor()
    await page.goto(shop.origin)
    assert.equal(page.url(), `${shop.origin}/ziwi/tn/fr`)

    // The footer leads from a product to the same one in another country.
    await page.goto(`${shop.origin}/ziwi/gb/en/${product}`)
    await page.getByRole('contentinfo').getByRole('link', { name: 'France · Français' }).click()
    await page.waitForURL(`${shop.origin}/ziwi/fr/fr/${product}`)
    await page.getByRole('heading', { level: 1, name: `Pull col rond en mérinos ${word}` }).waitFor()
    await keeps('fr-FR')
    await page.goto(shop.origin)
    assert.equal(page.url(), `${shop.origin}/ziwi/fr/fr`)
  })
})

/** Types one text in each language into the three fields of a group. */
async function write(group, textIn) {
  for (const [language, field] of Object.entries({ en: 'English', fr: 'Français', ar: 'العربية' }))
    await group.getByRole('textbox', { name: field }).fill(textIn(words[language]))
}

/** The pictures in a part of a page, in their order. One and the same picture has one id, in the admin and in the shop. */
async function picturesOf(part) {
  const all = part.getByRole('img')
  // The browser fetches a picture further down when somebody comes near it.
  for (const image of await all.all()) await image.evaluate((image) => (image.loading = 'eager'))
  return await all.evaluateAll((all) =>
    Promise.all(
      all.map(async (image) => {
        await image.decode()
        return /\/pictures\/([^/]+)\//.exec(image.currentSrc)[1]
      }),
    ),
  )
}

/** What a person reads: without the invisible signs for the direction, and with one kind of space. */
const asRead = (text) =>
  text
    .replaceAll(/[\u200e\u200f\u2068\u2069]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()

/** The price beside the name of a product. */
const priceOn = async (page) => asRead(await page.getByRole('main').locator('h1 + p').innerText())

/** What a person reads between the top and the foot of a page of the shop, line by line, once its title stands there. */
async function read(page, title) {
  await page.getByRole('heading', { level: 1, name: title }).waitFor()
  return (await page.getByRole('main').innerText()).split('\n').filter(Boolean)
}
