// S8: the card of a product says how many colours there are, and "Sold out" or "New" when it is true. The page New shows what
// was first shown in the last 30 days. The built API answers on a database of its own, and the built shop shows it.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { addCategory, addProducts, putInto } from '../catalogue.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const texts = (language) =>
  JSON.parse(readFileSync(new URL(`../../messages/${language}.json`, import.meta.url), 'utf8'))

const api = await startApi()

describe('the card of a product, and the page New', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
    // The crew-neck is new for one more hour, the kaftan is not any more. The filled-in products have pieces, the others none.
    await api.fill('first', word)
    await api.fill('second', word)
    await firstShown('Merino', '29 days 23 hours')
    await firstShown('Kaftan', '30 days 1 hour')
    for (const [name, colours] of [
      ['Cap', 1],
      ['Scarf', 3],
      ['Coat', 11],
    ]) {
      await addProducts(api, `${name}-${word}`, 1, ['TND', 'EUR'])
      await addColours(`${name}-${word}`, colours)
    }
    const women = await addCategory(api, { en: `Women ${word}` })
    for (const name of ['Merino', 'Kaftan', 'Cap', 'Scarf', 'Coat']) await putInto(api, women, name)
    await addProducts(api, `Garment-${word}`, 22, ['TND', 'EUR'])
    // So the United Kingdom has only the kaftan.
    await api.run(`DELETE FROM price WHERE currency = 'GBP'
      AND variant_id IN (SELECT id FROM variant WHERE code LIKE 'MERINO-%')`)
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  const firstShown = (name, ago) =>
    api.run(`UPDATE product SET first_shown_at = now() - interval '${ago}'
      WHERE id IN (SELECT product_id FROM product_text WHERE language = 'en' AND name LIKE '${name}%')`)

  /** Gives a product of `addProducts` more colours like its first one, so that it has so many. */
  const addColours = (name, count) =>
    api.run(`WITH c AS MATERIALIZED (SELECT product_id, uuidv7() AS id, uuidv7() AS variant_id,
          lower('${name}-colour-' || n) AS address, n
          FROM product_text, generate_series(2, ${count}) n WHERE language = 'en' AND name = '${name} 1'),
        ic AS (INSERT INTO colour (id, product_id, place, address) SELECT id, product_id, n, address FROM c),
        ict AS (INSERT INTO colour_text (colour_id, language, name) SELECT id, 'en', 'Colour ' || n FROM c),
        icp AS (INSERT INTO picture (colour_id, place, width, height) SELECT id, 1, 800, 1000 FROM c),
        iv AS (INSERT INTO variant (id, colour_id, size_id, code)
          SELECT c.variant_id, c.id, size.id, upper(c.address) FROM c, size WHERE size.name = '${name}')
      INSERT INTO price (variant_id, currency, amount, holds_from)
        SELECT variant_id, currency, 5900, now() - interval '1 day' FROM c, unnest(ARRAY['TND', 'EUR']) currency`)

  async function open(path) {
    const response = await fetch(`${shop.origin}${path}`)
    const html = await response.text()
    const main = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? ''
    const links = [...main.matchAll(/<a\b[^>]* href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, href, inside]) => ({
      href,
      words: wordsOf(inside),
    }))
    /** What each card says, by the address of its product. */
    const cards = Object.fromEntries(
      links
        .filter(({ href }) => href.includes('/products/'))
        .map(({ href, words }) => [decodeURI(href.split('/').at(-1)), words]),
    )
    return { response, html, main, links, cards, title: html.match(/<title>([^<]*)<\/title>/)?.[1] }
  }
  /** The same for a page of New. Its address is the same in each run, so it is made anew first. */
  const openNew = async (path) => {
    await shop.renew(path)
    return open(path)
  }

  test('a card shows the colours and the label of its product', async () => {
    const address = {
      merino: `merino-crew-neck-${word}-navy`,
      kaftan: `kaftan-قفطان-${word}-white`,
      cap: `cap-${word}-1`,
      scarf: `scarf-${word}-1`,
      coat: `coat-${word}-1`,
    }
    // The name first, then the label: so a screen reader says them too. One colour is not counted.
    const said = {
      '/ziwi/tn/ar': {
        merino: `كنزة ميرينو بياقة مستديرة ${word} جديد ابتداءً من 177,000 د.ت. لونان`,
        kaftan: `قفطان ${word} 267,000 د.ت.`,
        cap: `Cap-${word} 1 نفدت الكمية 5,900 د.ت.`,
        scarf: `Scarf-${word} 1 نفدت الكمية 5,900 د.ت. 3 ألوان`,
        coat: `Coat-${word} 1 نفدت الكمية 5,900 د.ت. 11 لونًا`,
      },
      '/ziwi/fr/fr': {
        merino: `Pull col rond en mérinos ${word} Nouveauté À partir de 59,00 € 2 couleurs`,
        kaftan: `Kaftan قفطان ${word} 89,00 €`,
        cap: `Cap-${word} 1 Épuisé 59,00 €`,
        scarf: `Scarf-${word} 1 Épuisé 59,00 € 3 couleurs`,
        coat: `Coat-${word} 1 Épuisé 59,00 € 11 couleurs`,
      },
      '/ziwi/fr/en': {
        merino: `Merino crew-neck ${word} New From €59.00 2 colours`,
        kaftan: `Kaftan قفطان ${word} €89.00`,
        cap: `Cap-${word} 1 Sold out €59.00`,
        scarf: `Scarf-${word} 1 Sold out €59.00 3 colours`,
        coat: `Coat-${word} 1 Sold out €59.00 11 colours`,
      },
    }
    for (const [home, words] of Object.entries(said)) {
      const { response, cards } = await open(`${home}/categories/women-${word}`)
      assert.equal(response.status, 200)
      const wanted = Object.fromEntries(Object.entries(words).map(([product, words]) => [address[product], words]))
      assert.deepEqual(cards, wanted, home)
    }
  })

  test('New shows what was first shown in the last 30 days, in pages of 24, each with an address and a title of its own', async () => {
    for (const { home, title, second } of [
      { home: '/ziwi/tn/ar', title: 'وصل حديثًا', second: 'وصل حديثًا – الصفحة 2' },
      { home: '/ziwi/fr/fr', title: 'Nouveautés', second: 'Nouveautés – page 2' },
      { home: '/ziwi/fr/en', title: 'New', second: 'New – page 2' },
    ]) {
      const pages = [await openNew(`${home}/new`), await openNew(`${home}/new/2`)]
      assert.deepEqual(
        pages.map(({ response, title }) => [response.status, title]),
        [
          [200, `${title} | ZIWI`],
          [200, `${second} | ZIWI`],
        ],
      )
      const [first, next] = pages.map(({ cards }) => Object.keys(cards))
      assert.deepEqual([first.length, next.length], [24, 2])
      const wanted = [
        `merino-crew-neck-${word}-navy`,
        ...['cap', 'scarf', 'coat'].map((name) => `${name}-${word}-1`),
        ...Array.from({ length: 22 }, (_, at) => `garment-${word}-${at + 1}`),
      ]
      assert.deepEqual([...first, ...next].toSorted(), wanted.toSorted(), home)
      // The one that was first shown before all the others stands last.
      assert.equal(next.at(-1), wanted[0])

      assert.match(pages[0].main, new RegExp(`<h1[^>]*>${title}</h1>`))
      assert.ok(pages[0].links.some(({ href }) => href === `${home}/new/2`))
      assert.ok(pages[1].links.some(({ href }) => href === `${home}/new`))
      assert.doesNotMatch(pages[0].html, /<meta name="robots"/)
      // The list of countries leads to New in each of them, from its next page too.
      for (const place of ['/ziwi/tn/fr', '/ziwi/gb/en'])
        assert.ok(pages[1].html.includes(` href="${place}/new"`), place)
      assert.match(pages[0].response.headers.get('cache-control'), /\bs-maxage=60\b/)
    }
  })

  test('its first page has one address, and there is no page after the last one', async () => {
    for (const end of ['/1', '/0', '/02', '/3', '/two', '/2/2']) {
      assert.equal((await open(`/ziwi/fr/en/new${end}`)).response.status, 404, end)
    }
  })

  test('when nothing is new in a country, New says so, leads on, and is in no list for search engines', async () => {
    for (const language of ['ar', 'fr', 'en']) {
      const { New, NotFound } = texts(language)
      const home = `/ziwi/gb/${language}`
      const { response, html, main, links, cards } = await openNew(`${home}/new`)

      assert.equal(response.status, 200)
      assert.deepEqual(cards, {})
      assert.ok(wordsOf(main).includes(New.empty), `${home}: ${New.empty}`)
      assert.deepEqual(links, [{ href: home, words: NotFound.home }])
      assert.match(html, /<meta name="robots" content="noindex"\/>/)

      const list = await (await fetch(`${shop.origin}${home}/sitemap.xml`)).text()
      assert.ok(list.includes(`${home}/products/`), home)
      assert.ok(!list.includes('/new'), home)
    }
    const inFrance = await (await fetch(`${shop.origin}/ziwi/fr/en/sitemap.xml`)).text()
    for (const page of ['/new', '/new/2']) assert.ok(inFrance.includes(`/ziwi/fr/en${page}</loc>`), page)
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
