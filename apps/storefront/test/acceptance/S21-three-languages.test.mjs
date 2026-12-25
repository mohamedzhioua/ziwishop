// S21: the whole shop front in Arabic, French and English, each at its own address; Arabic reads from right to left.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

import { startShop } from '../shop.mjs'

const LANGUAGES = [
  { language: 'ar', dir: 'rtl', title: 'معاطف الشتاء', notFound: 'لم نجد هذه الصفحة' },
  { language: 'fr', dir: 'ltr', title: 'Manteaux d’hiver', notFound: 'Cette page est introuvable' },
  { language: 'en', dir: 'ltr', title: 'Winter coats', notFound: 'We cannot find this page' },
]

let shop
before(async () => {
  shop = await startShop()
})
after(() => shop?.stop())

const open = (address, headers = {}) => fetch(`${shop.origin}${address}`, { headers, redirect: 'manual' })
function hasFrame(html, { language, dir }) {
  assert.match(html, new RegExp(`<html[^>]* lang="${language}" dir="${dir}"`))
  assert.equal(html.match(/<html/g).length, 1, 'the page has more than one <html>')
}

for (const each of LANGUAGES) {
  const { language } = each

  test(`/${language} answers in its language and direction, and leads to the other two`, async () => {
    const response = await open(`/${language}`)
    const html = await response.text()

    assert.equal(response.status, 200)
    hasFrame(html, each)
    assert.match(html, new RegExp(`<h1[^>]*>${each.title}</h1>`))
    for (const other of LANGUAGES) {
      const link = html.match(/<a [^>]*>/g).find((tag) => tag.includes(` lang="${other.language}"`))
      assert.ok(link?.includes(` href="/${other.language}"`), `no link to ${other.language}`)
    }
  })

  test(`/${language}: an unknown address answers 404 in its language`, async () => {
    const response = await open(`/${language}/no-such-page`)
    const html = await response.text()

    assert.equal(response.status, 404)
    hasFrame(html, each)
    assert.match(html, new RegExp(`<h1[^>]*>${each.notFound}</h1>`))
  })
}

test('every page names the three languages to search engines', async () => {
  const link = (await open('/fr')).headers.get('link') ?? ''
  for (const { language } of LANGUAGES) {
    assert.ok(link.includes(`<${shop.origin}/${language}>; rel="alternate"; hreflang="${language}"`), link)
  }
})

test('an address without a language leads to the reader’s own one, and to English when it is none of the three', async () => {
  for (const [asked, expected] of [
    ['ar-TN,ar;q=0.9,en;q=0.5', '/ar'],
    ['fr-CA,fr;q=0.9', '/fr'],
    ['de-DE,de;q=0.9', '/en'],
    ['', '/en'],
  ]) {
    const response = await open('/', { 'accept-language': asked })
    assert.equal(response.status, 307)
    assert.equal(new URL(response.headers.get('location'), shop.origin).pathname, expected, asked)
  }
})
