// The list pages: a category with the way to it, its smaller groups, its cards and its next pages, and a collection. The
// built API answers on a database of its own, and the built shop shows it.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../api/test/support/running-api.mjs'
import { addCategory, addCollection, addProducts, putInto, putIntoCollection } from './catalogue.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const women = `/categories/women-${word}`
const dresses = `${women}-dresses`
const summer = `${dresses}-summer`
const shirts = `${women}-shirts`
/** A collection with the name of the category. It has the same address behind another front part. */
const collection = `/collections/women-${word}`
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))

const api = await startApi()

describe('the page of a category', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
    const top = await addCategory(api, { en: `Women ${word}`, fr: `Femme ${word}`, ar: `نساء ${word}` })
    const below = await addCategory(api, { en: 'Dresses', fr: 'Robes', ar: 'فساتين' }, top)
    const smaller = await addCategory(api, { en: 'Summer', fr: 'Été' }, below)
    await addCategory(api, { en: 'Party' }, below)
    const onlyInFrance = await addCategory(api, { en: 'Shirts' }, top)

    await api.fill('first', word)
    await putInto(api, smaller, 'Merino')
    await addProducts(api, `Garment-${word}`, 60)
    await putInto(api, top, 'Garment')
    await addProducts(api, `Shirt-${word}`, 1, ['EUR'])
    await putInto(api, onlyInFrance, 'Shirt')

    const women = await addCollection(api, { en: `Women ${word}`, fr: `Au féminin ${word}` })
    // One is sold in France alone, and 24 everywhere: 'Garment 2', 'Garment 20' to 'Garment 29' and so on.
    for (const name of ['Shirt', 'Merino', `Garment-${word} 1`, `Garment-${word} 2`, `Garment-${word} 9`]) {
      await putIntoCollection(api, women, name)
    }
    const party = await addCollection(api, { en: `Party ${word}` })
    await putIntoCollection(api, party, 'Shirt')
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  async function open(path) {
    const response = await fetch(`${shop.origin}${path}`)
    const html = await response.text()
    const main = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? ''
    // Each link between the top and the foot of the page: where it leads, and what it says.
    const links = [...main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, tag, inside]) => ({
      href: tag.match(/ href="([^"]*)"/)[1],
      words: tag.match(/ aria-label="([^"]*)"/)?.[1] ?? wordsOf(inside),
    }))
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
    return { response, html, main, links, title, words: wordsOf(main) }
  }
  const cards = ({ links }) => links.filter(({ href }) => href.includes('/products/'))

  test('shows the way to it, its smaller groups and its cards, each with its label, the price of the first colour and how many colours there are', async () => {
    for (const { language, way, name, group, product, price } of [
      {
        language: 'ar',
        way: `نساء ${word}`,
        name: 'فساتين',
        group: 'Summer',
        product: `كنزة ميرينو بياقة مستديرة ${word} جديد`,
        price: 'ابتداءً من 59.00 € لونان',
      },
      {
        language: 'fr',
        way: `Femme ${word}`,
        name: 'Robes',
        group: 'Été',
        product: `Pull col rond en mérinos ${word} Nouveauté`,
        price: 'À partir de 59,00 € 2 couleurs',
      },
      {
        language: 'en',
        way: `Women ${word}`,
        name: 'Dresses',
        group: 'Summer',
        product: `Merino crew-neck ${word} New`,
        price: 'From €59.00 2 colours',
      },
    ]) {
      const home = `/ziwi/fr/${language}`
      const { response, main, links, title } = await open(`${home}${dresses}`)

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('x-nextjs-cache'), 'MISS', 'a page of an earlier run')
      assert.match(main, new RegExp(`<h1[^>]*>${name}</h1>`))
      assert.equal(title, `${name} – ${way} | ZIWI`)
      // Nothing is in "Party", so no link leads there.
      assert.deepEqual(links, [
        { href: `${home}${women}`, words: way },
        { href: `${home}${summer}`, words: group },
        { href: `${home}/products/merino-crew-neck-${word}-navy`, words: `${product} ${price}` },
      ])
    }
    const { main } = await open(`/ziwi/fr/ar${dresses}`)
    assert.match(main, /<span lang="en" dir="ltr">Summer<\/span>/)
  })

  test('each card shows the first picture of its colour, with a text that says what it shows', async () => {
    const { products } = await (await fetch(`${api.origin}/api/shop/ziwi${women}?country=fr&language=fr`)).json()
    const pictures = [...(await open(`/ziwi/fr/fr${women}`)).main.matchAll(/<img\b[^>]*>/g)].map(([tag]) =>
      Object.fromEntries(
        [...tag.matchAll(/ ([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name.toLowerCase(), value]),
      ),
    )

    assert.equal(pictures.length, 24)
    for (const [at, { srcset, sizes, alt, lang, loading }] of pictures.entries()) {
      const { path } = products[at].picture
      assert.equal(srcset, [400, 800, 1200, 1600].map((width) => `${path}/${width}.webp ${width}w`).join(', '))
      assert.equal(sizes, '(min-width: 64rem) 25vw, 50vw')
      assert.equal(loading, at < 4 ? 'eager' : 'lazy')
      // Only one of them has its names in French. The other names came in English, and say so.
      const isFrench = alt === `Pull col rond en mérinos ${word} – Bleu marine`
      if (!isFrench) assert.match(alt, new RegExp(`^(Garment|Shirt)-${word} \\d+ – Navy$`))
      assert.equal(lang, isFrench ? undefined : 'en', alt)
    }
    const inFrench = pictures.find(({ lang }) => !lang)
    const file = await fetch(`${shop.origin}${inFrench.srcset.split(' ')[0]}`)
    assert.deepEqual([file.status, file.headers.get('content-type')], [200, 'image/webp'])
  })

  test('has 24 products on each page and real links to the others. Each next page has a title and an address of its own', async () => {
    const pages = []
    for (const path of [women, `${women}/2`, `${women}/3`]) {
      const page = await open(`/ziwi/gb/en${path}`)
      assert.equal(page.response.status, 200, path)
      pages.push(page)
    }
    const names = pages.map((page) => cards(page).map(({ href }) => href.split('/').at(-1)))
    assert.deepEqual(
      names.map(({ length }) => length),
      [24, 24, 13],
    )
    assert.equal(new Set(names.flat()).size, 61)
    assert.deepEqual(
      pages.map(({ title }) => title),
      [`Women ${word} | ZIWI`, `Women ${word} – page 2 | ZIWI`, `Women ${word} – page 3 | ZIWI`],
    )

    const to = ({ links }) => links.filter(({ words }) => /^(Previous|Next|Page \d+)$/.test(words))
    const [first, second, third] = [women, `${women}/2`, `${women}/3`].map((path) => `/ziwi/gb/en${path}`)
    assert.deepEqual(to(pages[0]), [
      { href: second, words: 'Page 2' },
      { href: third, words: 'Page 3' },
      { href: second, words: 'Next' },
    ])
    assert.deepEqual(to(pages[1]), [
      { href: first, words: 'Previous' },
      { href: first, words: 'Page 1' },
      { href: third, words: 'Page 3' },
      { href: third, words: 'Next' },
    ])
    assert.deepEqual(to(await open(`/ziwi/gb/en${dresses}`)), [])
  })

  test('leads to the first page of the same category in the other countries and languages', async () => {
    const { html } = await open(`/ziwi/gb/en${women}/2`)
    for (const place of [
      '/ziwi/tn/ar',
      '/ziwi/tn/fr',
      '/ziwi/tn/en',
      '/ziwi/fr/fr',
      '/ziwi/fr/ar',
      '/ziwi/fr/en',
      '/ziwi/gb/en',
      '/ziwi/gb/ar',
      '/ziwi/gb/fr',
    ]) {
      assert.ok(html.includes(` href="${place}${women}"`), `no link to it in ${place}`)
    }
  })

  test('answers 404 when no category has the address, and for a page that is not there', async () => {
    const { NotFound } = texts('en')
    const paths = ['/1', '/0', '/02', '/4', '/-2', '/2.0', '/two', '/2/2', '/99999999999999999999'].map(
      (end) => `${women}${end}`,
    )
    const addresses = [`none-${word}`, '%00', `women-${word}%00`, `%D9%82%D9`, 'x'.repeat(101)]
    for (const path of [...paths, `${dresses}/2`, ...addresses.map((address) => `/categories/${address}`)]) {
      const { response, title } = await open(`/ziwi/gb/en${path}`)
      assert.equal(response.status, 404, path)
      assert.equal(title, `${NotFound.title} | ZIWI`, path)
    }
  })

  test('says so when it has nothing to show in a country, leads on, and asks search engines not to keep it', async () => {
    const noindex = /<meta name="robots" content="noindex"\/>/
    for (const [place, language] of [
      ['/ziwi/tn/ar', 'ar'],
      ['/ziwi/tn/fr', 'fr'],
      ['/ziwi/gb/en', 'en'],
    ]) {
      const { List } = texts(language)
      const { response, html, words, links } = await open(`${place}${shirts}`)
      assert.equal(response.status, 200)
      assert.match(html, noindex)
      assert.ok(words.includes(List.empty), `${place}: ${List.empty}`)
      assert.deepEqual(links.at(-1), { href: `${place}/new`, words: List.toNew })
      assert.equal((await open(`${place}${shirts}/2`)).response.status, 404)
      // And the one above it does not lead there.
      assert.ok(!(await open(`${place}${women}`)).main.includes(`href="${place}${shirts}"`), place)
    }

    const inFrance = await open(`/ziwi/fr/en${shirts}`)
    assert.doesNotMatch(inFrance.html, noindex)
    assert.equal(cards(inFrance).length, 1)
    assert.ok((await open(`/ziwi/fr/en${women}`)).main.includes(`href="/ziwi/fr/en${shirts}"`))
  })

  test('is made the same way for a collection: its name, its cards, its next pages, and what it says when it is empty', async () => {
    const first = await open(`/ziwi/fr/fr${collection}`)
    assert.equal(first.response.status, 200)
    assert.match(first.main, new RegExp(`<h1[^>]*>Au féminin ${word}</h1>`))
    assert.equal(first.title, `Au féminin ${word} | ZIWI`)
    assert.equal(cards(first).length, 24)
    // A collection stands under nothing, and has no smaller groups: its links are the cards and the other page.
    const second = `/ziwi/fr/fr${collection}/2`
    assert.deepEqual(
      first.links.filter((link) => !cards(first).includes(link)),
      [
        { href: second, words: 'Page 2' },
        { href: second, words: 'Suivant' },
      ],
    )
    assert.ok(first.html.includes(` href="/ziwi/gb/en${collection}"`), 'no link to it in another country')
    const next = await open(second)
    assert.equal(next.title, `Au féminin ${word} – page 2 | ZIWI`)
    assert.equal(cards(next).length, 1)
    // Its name is missing in Arabic, and then says in which language it is.
    const inArabic = await open(`/ziwi/fr/ar${collection}`)
    assert.match(inArabic.main, new RegExp(`<h1[^>]*><span lang="en" dir="ltr">Women ${word}</span></h1>`))

    const gone = ['/1', '/3', '/02', '/two'].map((end) => `${collection}${end}`)
    for (const path of [...gone, `/collections/none-${word}`, '/collections/%00', `${collection}-dresses`]) {
      assert.equal((await open(`/ziwi/fr/fr${path}`)).response.status, 404, path)
    }
    assert.equal((await open(`/ziwi/gb/en${collection}/2`)).response.status, 404)

    const { List } = texts('en')
    const empty = await open(`/ziwi/gb/en/collections/party-${word}`)
    assert.equal(empty.response.status, 200)
    assert.match(empty.html, /<meta name="robots" content="noindex"\/>/)
    assert.ok(empty.words.includes(List.empty))
    assert.deepEqual(empty.links, [{ href: '/ziwi/gb/en/new', words: List.toNew }])
  })

  test('is kept for a minute, and opens from what was kept while the API is down. Any other page then fails', async () => {
    await open(`/ziwi/fr/fr${women}/2`)
    const { response } = await open(`/ziwi/fr/fr${women}/2`)
    assert.equal(response.headers.get('x-nextjs-cache'), 'HIT')
    assert.match(response.headers.get('cache-control'), /\bs-maxage=60\b/)

    await api.stop()
    assert.equal((await open(`/ziwi/fr/fr${women}/2`)).response.status, 200)
    assert.equal((await open(`/ziwi/fr/fr${women}/3`)).response.status, 500)
    await api.start()
    // The first answer of an API that has just started can take longer than the 3 seconds that the shop waits, on a busy computer.
    // So it is asked once more, as a buyer would. A failure that was kept would answer again.
    const { response: back } = await open(`/ziwi/fr/fr${women}/3`)
    assert.equal(back.ok ? back.status : (await open(`/ziwi/fr/fr${women}/3`)).response.status, 200)
  })

  // Stands last: from here on nothing is new any more.
  test('leads home when it has nothing to show and New has nothing either, and so does a collection', async () => {
    await api.run(`UPDATE product SET first_shown_at = now() - interval '31 days'`)
    for (const [place, path] of [
      ['/ziwi/fr/fr', `${dresses}-party`],
      ['/ziwi/tn/fr', `/collections/party-${word}`],
    ]) {
      const { List, NotFound } = texts('fr')
      const { response, words, links } = await open(`${place}${path}`)
      assert.equal(response.status, 200)
      assert.ok(words.includes(List.empty), place)
      assert.deepEqual(links.at(-1), { href: place, words: NotFound.home })
    }
  })
})

/** What a reader sees, in one line. The invisible signs for the direction and the kinds of space are evened out. */
function wordsOf(html) {
  return html
    .replaceAll(/<!--.*?-->/g, '')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}
