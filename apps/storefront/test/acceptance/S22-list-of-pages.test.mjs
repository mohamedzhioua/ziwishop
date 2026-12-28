// S22, first part: the list of pages for search engines, at /sitemap.xml.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { startShop } from '../shop.mjs'

const LANGUAGES = ['ar', 'fr', 'en']
const word = randomBytes(4).toString('hex')
const api = await startApi()

describe('the list of pages for search engines', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  /** Each address of the list, with the same page in the other countries and languages as the list names them. */
  const list = async (headers = {}) => {
    const response = await fetch(`${shop.origin}/sitemap.xml`, { headers })
    assert.equal(response.status, 200)
    const entries = [...(await response.text()).matchAll(/<url>(.*?)<\/url>/gs)].map(([, entry]) => [
      entry.match(/<loc>([^<]*)<\/loc>/)[1],
      Object.fromEntries([...entry.matchAll(/ hreflang="([^"]*)" href="([^"]*)"/g)].map(([, to, at]) => [to, at])),
    ])
    assert.equal(new Set(entries.map(([address]) => address)).size, entries.length, 'an address stands there twice')
    return Object.fromEntries(entries)
  }
  /** What the list has for one page: an entry in each language of these countries, and each names all of them. */
  const everywhere = (path, countries = ['tn', 'fr', 'gb'], origin = shop.origin, extra = {}) => {
    const places = countries.flatMap((country) =>
      LANGUAGES.map((language) => [
        `${language}-${country.toUpperCase()}`,
        `${origin}/${country}/${language}${encodeURI(path)}`,
      ]),
    )
    const named = { ...Object.fromEntries(places), ...extra }
    return Object.fromEntries(Object.values(named).map((address) => [address, named]))
  }
  // "/" asks for the country, so it is the one for everybody else.
  const homes = (origin) => everywhere('', undefined, origin, { 'x-default': `${origin}/` })

  test('the list for search engines holds "/", and the home page and every product page in each country and language, also of a product added after the build; each names the others, and every address in it opens', async () => {
    assert.deepEqual(await list(), homes(shop.origin))

    await api.fill('first', word)
    await api.fill('second', word)
    // In the United Kingdom the kaftan has no price, so it has no page there.
    await api.run(`DELETE FROM price WHERE currency = 'GBP'
      AND variant_id IN (SELECT id FROM variant WHERE code LIKE 'KAFTAN-%')`)
    const pages = await list()

    assert.deepEqual(pages, {
      ...homes(shop.origin),
      ...everywhere(`/products/merino-crew-neck-${word}-navy`),
      ...everywhere(`/products/merino-crew-neck-${word}-sand`),
      ...everywhere(`/products/kaftan-قفطان-${word}-white`, ['tn', 'fr']),
    })
    for (const address of Object.keys(pages)) assert.equal((await fetch(address)).status, 200, address)
  })

  test('each address starts like the one that nginx was asked for', async () => {
    const pages = await list({ 'x-forwarded-host': 'shop.example', 'x-forwarded-proto': 'https' })
    const wanted = homes('https://shop.example')
    for (const address of Object.keys(wanted)) assert.deepEqual(pages[address], wanted[address], address)
    const named = Object.entries(pages).flatMap(([address, others]) => [address, ...Object.values(others)])
    assert.ok(named.every((address) => address.startsWith('https://shop.example/')))
  })

  test('without the API it is an error, not a list that says the shop is empty', async () => {
    await api.stop()
    assert.equal((await fetch(`${shop.origin}/sitemap.xml`)).status, 500)
  })
})
