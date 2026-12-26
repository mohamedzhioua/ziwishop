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

  const list = async (headers = {}) => {
    const response = await fetch(`${shop.origin}/sitemap.xml`, { headers })
    assert.equal(response.status, 200)
    return [...(await response.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, address]) => address)
  }
  const inEachLanguage = (path, origin = shop.origin) =>
    LANGUAGES.map((language) => `${origin}/${language}${encodeURI(path)}`)

  test('the list for search engines holds the home page and every product page in three languages, also of a product added after the build, and every address in it opens', async () => {
    assert.deepEqual(await list(), inEachLanguage(''))

    await api.fill('first', word)
    await api.fill('second', word)
    const addresses = await list()

    assert.deepEqual(
      addresses.toSorted(),
      [
        ...inEachLanguage(''),
        ...inEachLanguage(`/products/merino-crew-neck-${word}-navy`),
        ...inEachLanguage(`/products/merino-crew-neck-${word}-sand`),
        ...inEachLanguage(`/products/kaftan-قفطان-${word}-white`),
      ].toSorted(),
    )
    for (const address of addresses) assert.equal((await fetch(address)).status, 200, address)
  })

  test('each address starts like the one that nginx was asked for', async () => {
    const addresses = await list({ 'x-forwarded-host': 'shop.example', 'x-forwarded-proto': 'https' })
    for (const address of inEachLanguage('', 'https://shop.example')) assert.ok(addresses.includes(address), address)
    assert.ok(addresses.every((address) => address.startsWith('https://shop.example/')))
  })

  test('without the API it is an error, not a list that says the shop is empty', async () => {
    await api.stop()
    assert.equal((await fetch(`${shop.origin}/sitemap.xml`)).status, 500)
  })
})
