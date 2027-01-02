// S11: the sizes of a product are buttons, and a sold-out one stays among them. This reads the page as the server sends it, so
// all of it is there without a script. What a click does is in step-2.test.mjs.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const address = (colour) => `/products/merino-crew-neck-${word}-${colour}`
const PIECES = 739_139
const PLACES = [
  {
    home: '/ziwi/tn/ar',
    prices: ['177,000 د.ت.', '192,000 د.ت.'],
    soldOut: 'نفدت الكمية',
    all: 'نفد هذا اللون بكل مقاساته.',
    large: 'كبير',
  },
  {
    home: '/ziwi/fr/fr',
    prices: ['59,00 €', '64,00 €'],
    soldOut: 'Épuisé',
    all: 'Cette couleur est épuisée dans toutes les tailles.',
    large: 'Grand',
  },
  {
    home: '/ziwi/gb/en',
    prices: ['£49.00', '£54.00'],
    soldOut: 'Sold out',
    all: 'This colour is sold out in every size.',
    large: 'L',
  },
]

const api = await startApi()

describe('the sizes of a product', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)

    const { products } = await ask('GET', '/products')
    const [navy, sand] = products[0].colours.map(({ variants }) => variants.map(({ id }) => id))
    const { stock } = await ask('GET', `/products/${products[0].id}`)
    // Navy: S is sold out, and there are many of L. Sand: every size is sold out.
    const pieces = new Map([[navy[0], 0], [navy[2], PIECES], ...sand.map((id) => [id, 0])])
    const lines = stock
      .filter(({ variantId }) => pieces.has(variantId))
      .map(({ variantId, pieces: seen }) => ({ variantId, seen, pieces: pieces.get(variantId) }))
    await ask('POST', '/stock/changes', { reason: 'counted', lines })

    const { sizes } = await ask('GET', '/sizes')
    const large = sizes.find(({ name }) => name === 'L')
    const names = { ar: 'كبير', fr: 'Grand', en: null }
    large.texts = Object.entries(names).map(([language, name]) => ({ language, name }))
    await ask('PUT', '/sizes', { sizes })
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  async function ask(method, path, sent) {
    const response = await fetch(`${api.origin}/api/admin/ziwi${path}`, {
      method,
      headers: sent && { 'content-type': 'application/json' },
      body: sent && JSON.stringify(sent),
    })
    const answer = await response.json()
    assert.equal(response.status, 200, JSON.stringify(answer))
    return answer
  }
  async function open(path) {
    const response = await fetch(`${shop.origin}${path}`)
    const html = await response.text()
    assert.equal(response.status, 200)
    /** Each button: what it says, and its radio button. */
    const buttons = [...html.matchAll(/<label.*?<\/label>/gs)].map(([label]) => ({
      says: wordsOf(label),
      radio: label.match(/<input[^>]*>/)[0],
    }))
    return { html, words: wordsOf(html), buttons }
  }
  // Not the names of the look, such as `disabled:border-line`.
  const isDisabled = ({ radio }) => / disabled[=\s/>]/.test(radio)
  const isChecked = ({ radio }) => / checked[=\s/>]/.test(radio)

  test('a sold-out size is shown and cannot be chosen', async () => {
    for (const { home, prices, soldOut, all, large } of PLACES) {
      const { words, buttons } = await open(`${home}${address('navy')}`)

      assert.deepEqual(
        buttons.map(({ says }) => says),
        [`S ${prices[0]} ${soldOut}`, `M ${prices[0]}`, `${large} ${prices[1]}`],
        home,
      )
      assert.deepEqual(buttons.map(isDisabled), [true, false, false], home)
      assert.deepEqual(buttons.map(isChecked), [false, false, false], home)
      for (const { radio } of buttons) {
        assert.match(radio, / type="radio"/)
        assert.match(radio, / name="size"/)
      }
      assert.ok(!words.includes(all), home)
    }
  })

  test('a colour that is sold out in every size keeps its page, says so, and stays in the list for search engines', async () => {
    for (const { home, all } of PLACES) {
      const list = await (await fetch(`${shop.origin}${home}/sitemap.xml`)).text()
      const { words, buttons } = await open(`${home}${address('sand')}`)

      assert.ok(words.includes(all), `${home}: no "${all}"`)
      assert.deepEqual(buttons.map(isDisabled), [true, true, true], home)
      assert.ok(list.includes(`${home}${address('sand')}</loc>`), `${home}: not in the list`)
    }
  })

  test('nowhere in the page stands how many pieces there are', async () => {
    for (const { home } of PLACES) {
      const { html } = await open(`${home}${address('navy')}`)
      assert.ok(!html.includes(String(PIECES)), home)
    }
  })
})

/** What a person reads or hears, in one line. The invisible signs for the direction and the kinds of space are evened out. */
function wordsOf(html) {
  return html
    .replaceAll(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replaceAll(/<!--.*?-->/g, '')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}
