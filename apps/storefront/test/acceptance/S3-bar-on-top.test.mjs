// S3: the bar on top, with a text for each country in each language. The built API answers on a database of its own, and the
// built shop shows it.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

const api = await startApi()

describe('the bar on top', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  /** Staff save the bar. `given` has the texts of a country by their language. What is not given is empty. */
  async function save(given) {
    const { version } = await (await fetch(`${api.origin}/api/admin/ziwi/bar`)).json()
    const countries = ['tn', 'fr', 'gb'].map((country) => ({
      country,
      texts: ['ar', 'fr', 'en'].map((language) => ({ language, text: given[country]?.[language] ?? null })),
    }))
    const response = await fetch(`${api.origin}/api/admin/ziwi/bar`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version, countries }),
    })
    assert.equal(response.status, 200, await response.text())
  }

  /** What stands between the way past the menu and the header, as the server sends it: so nothing moves when it is drawn. */
  async function bar(path) {
    const html = await (await fetch(`${shop.origin}${path}`)).text()
    const [, inside] =
      html.match(/<a href="#content"[^>]*>[^<]*<\/a>(.*?)<header\b/s) ?? assert.fail(`${path}: no header`)
    return inside && inside.replace(/^<p\b[^>]*>(.*)<\/p>$/s, '$1')
  }
  /** The home pages have the same address in each run, so such a page is made anew first. */
  const newBar = async (path) => {
    await shop.renew(path)
    return bar(path)
  }

  test('the bar shows the text set in the admin', async () => {
    await save({
      tn: { ar: 'التوصيل خلال يومين', fr: 'Livraison en 2 jours', en: 'Delivery in 2 days' },
      fr: { fr: 'Livraison en 4 jours <b>', en: 'Delivery in 4 days' },
    })
    for (const [path, text] of [
      ['/ziwi/tn/ar', 'التوصيل خلال يومين'],
      ['/ziwi/tn/fr', 'Livraison en 2 jours'],
      ['/ziwi/fr/fr', 'Livraison en 4 jours &lt;b&gt;'],
      ['/ziwi/fr/en', 'Delivery in 4 days'],
      // Empty in this language: the main one stands in, and says so to a screen reader.
      ['/ziwi/fr/ar', '<span lang="en" dir="ltr">Delivery in 4 days</span>'],
      // Nobody has written one for this country.
      ['/ziwi/gb/en', ''],
    ]) {
      assert.equal(await newBar(path), text, path)
    }
    // It stands on every page of the country, also on one that is not there. "/" has no country, so it has none.
    assert.equal(await bar('/ziwi/fr/en/none'), 'Delivery in 4 days')
    assert.doesNotMatch(await (await fetch(shop.origin)).text(), /Delivery in/)
  })

  test('a new text is there once the minute of the page is over, and an empty one takes the bar away', async () => {
    await save({ gb: { en: 'Free returns' } })
    assert.equal(await newBar('/ziwi/gb/en'), 'Free returns')

    await save({ gb: { en: 'Sale ends on Sunday' } })
    // The page is kept for a minute.
    assert.equal(await bar('/ziwi/gb/en'), 'Free returns')
    const { headers } = await fetch(`${shop.origin}/ziwi/gb/en`)
    assert.match(headers.get('cache-control'), /\bs-maxage=60\b/)
    assert.equal(await newBar('/ziwi/gb/en'), 'Sale ends on Sunday')

    await save({})
    assert.equal(await newBar('/ziwi/gb/en'), '')
  })

  test('without the API there is no bar, and a home page that has one keeps it', async () => {
    await save({ gb: { fr: 'Retours gratuits' } })
    assert.equal(await newBar('/ziwi/gb/fr'), 'Retours gratuits')

    await api.stop()
    assert.equal(await bar('/ziwi/gb/fr/none'), '')
    await assert.rejects(shop.renew('/ziwi/gb/fr'))
    assert.equal(await bar('/ziwi/gb/fr'), 'Retours gratuits')
    await api.start()
  })
})
