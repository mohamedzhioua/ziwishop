// The way of one product: the command writes it into PostgreSQL, the API serves it, the built shop shows it. No answer of
// the API is written by hand here.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../api/test/support/running-api.mjs'
import { startShop } from './shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const navy = `/products/merino-crew-neck-${word}-navy`
const sand = `/products/merino-crew-neck-${word}-sand`
const white = `/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`
const texts = (language) => JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))

const api = await startApi()

describe('the page of a product', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  async function open(path) {
    const response = await fetch(`${shop.origin}${path}`)
    const html = await response.text()
    return { response, html, title: html.match(/<title>([^<]*)<\/title>/)?.[1], words: wordsOf(html) }
  }

  test('shows name, text, colours, sizes and price in the language of the address, also of a product added after the build', async () => {
    for (const { language, name, line, colour, other, from, large } of [
      {
        language: 'ar',
        name: 'كنزة ميرينو بياقة مستديرة',
        line: 'حياكة ناعمة من صوف الميرينو',
        colour: 'كحلي',
        other: 'رملي',
        from: '59.00 €',
        large: '64.00 €',
      },
      {
        language: 'fr',
        name: 'Pull col rond en mérinos',
        line: 'Une maille fine',
        colour: 'Bleu marine',
        other: 'Sable',
        from: '59,00 €',
        large: '64,00 €',
      },
      {
        language: 'en',
        name: 'Merino crew-neck',
        line: 'A fine knit in merino wool',
        colour: 'Navy',
        other: 'Sand',
        from: '€59.00',
        large: '€64.00',
      },
    ]) {
      const { response, html, title, words } = await open(`/ziwi/fr/${language}${navy}`)

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('x-nextjs-cache'), 'MISS', 'a page of an earlier run')
      assert.match(html, new RegExp(`<h1[^>]*>${name} ${word}</h1>`))
      assert.ok(title.startsWith(`${name} ${word}`) && title.endsWith(' | ZIWI'), title)
      for (const text of [line, colour, other]) assert.ok(words.includes(text), `${language}: no "${text}"`)
      assert.ok(
        words.includes(texts(language).Product.from.replace('{price}', from)),
        `${language}: no price with "from"`,
      )
      assert.match(
        html,
        new RegExp(`<a[^>]* href="/ziwi/fr/${language}${sand}"`),
        `${language}: no link to the other colour`,
      )
      assert.ok(words.includes(`S ${from} M ${from} L ${large}`), `${language}: the sizes with their prices`)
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
        assert.ok(html.includes(` href="${place}${navy}"`), `${language}: no link to this product in ${place}`)
      }
    }
  })

  test('has no "from" when all sizes cost the same, and marks a text that is there in English only', async () => {
    await api.fill('second', word)
    const { response, html, words } = await open(`/ziwi/fr/fr${white}`)

    assert.equal(response.status, 200)
    assert.match(html, new RegExp(`<h1[^>]*><span lang="en" dir="ltr">Kaftan قفطان ${word}</span></h1>`))
    assert.ok(words.includes(`Kaftan قفطان ${word} 89,00 €`), 'the price beside the name, without "from"')
    assert.match(html, new RegExp(`<a[^>]* href="/ziwi/fr/ar${white}"`), 'the switch to Arabic leaves the product')

    const arabic = await open(`/ziwi/fr/ar${white}`)
    assert.match(arabic.html, new RegExp(`<h1[^>]*>قفطان ${word}</h1>`))
    assert.ok(arabic.words.includes('A long cotton kaftan.'))
  })

  test('tells search engines nothing about price and stock where one cannot pay, and leaves out what nobody has written', async () => {
    const { html } = await open(`/ziwi/fr/en${navy}`)
    const facts = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]
    const { hasVariant, ...group } = JSON.parse(facts)

    assert.deepEqual(Object.keys(group).toSorted(), [
      '@context',
      '@type',
      'brand',
      'description',
      'name',
      'productGroupID',
      'variesBy',
    ])
    const inFull = ['@type', 'color', 'image', 'name', 'size', 'sku']
    assert.deepEqual(
      hasVariant.map((variant) => Object.keys(variant).toSorted()),
      [inFull, inFull, inFull, ['url']],
    )
  })

  test('is kept for a minute', async () => {
    await open(`/ziwi/fr/en${navy}`)
    const { response } = await open(`/ziwi/fr/en${navy}`)

    assert.equal(response.headers.get('x-nextjs-cache'), 'HIT')
    assert.match(response.headers.get('cache-control'), /\bs-maxage=60\b/)
  })

  test('answers 404 and says so in the language of the address when no product has this address', async () => {
    for (const language of ['ar', 'fr', 'en']) {
      const { NotFound } = texts(language)
      for (const address of [`none-${word}`, 'x'.repeat(101)]) {
        const { response, html, title } = await open(`/ziwi/fr/${language}/products/${address}`)

        assert.equal(response.status, 404)
        assert.equal(title, `${NotFound.title} | ZIWI`)
        // The browser draws these words. The server sends them as data.
        assert.ok(html.includes(NotFound.heading), `${language}: ${NotFound.heading}`)
      }
    }
  })

  test('opens from what was kept while the API is down; any other page fails, is not kept, and opens when the API is back', async () => {
    await open(`/ziwi/fr/en${navy}`)
    await api.stop()
    assert.equal((await open(`/ziwi/fr/en${navy}`)).response.status, 200)

    const { response, html } = await open(`/ziwi/fr/fr${sand}`)
    assert.equal(response.status, 500)
    assert.match(response.headers.get('cache-control'), /\bno-store\b/)
    assert.ok(html.includes(texts('fr').Unavailable.heading))

    await api.start()
    // Asked once more when the API has just started and is slow: why stands in `list-pages.test.mjs`.
    const { response: back } = await open(`/ziwi/fr/fr${sand}`)
    assert.equal(back.ok ? back.status : (await open(`/ziwi/fr/fr${sand}`)).response.status, 200)
  })
})

test('the shop does not start with an address of its own that is none, and names the setting', async () => {
  for (const SHOP_URL of ['shop.example', 'https://shop.example/tn']) {
    const starts = startShop({ SHOP_URL })
    starts.then((shop) => shop.stop()).catch(() => {}) // when it starts all the same, nobody else stops it
    await assert.rejects(starts, /did not start[\s\S]*SHOP_URL: must be an address/)
  }
})

/** What a reader sees of a page, in one line. The invisible signs for the direction and the kinds of space are evened out. */
function wordsOf(html) {
  return html
    .replaceAll(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replaceAll(/<!--.*?-->/g, '')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s+/g, ' ')
}
