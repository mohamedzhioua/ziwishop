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

const open = (address, headers = {}, redirect = 'manual') => fetch(`${shop.origin}${address}`, { headers, redirect })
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

  // The third one was cut off in the middle of a letter, as happens to an Arabic address in a chat.
  for (const address of ['no-such-page', 'no-such-file.txt', '%D9%8']) {
    test(`/${language}/${address}: an unknown address answers 404 in its language`, async () => {
      const response = await open(`/${language}/${address}`, {}, 'follow')
      const html = await response.text()

      assert.equal(response.status, 404)
      hasFrame(html, each)
      assert.match(html, new RegExp(`<h1[^>]*>${each.notFound}</h1>`))
      const switches = html.match(/<a [^>]*>/g).filter((tag) => / lang="/.test(tag))
      assert.deepEqual(
        switches.map((tag) => tag.match(/ href="\/([^/"]+)\/(?!ar\/|fr\/|en\/)/)?.[1]),
        LANGUAGES.map((other) => other.language),
      )
    })
  }
}

test('every page names the three languages to search engines', async () => {
  const link = (await open('/fr')).headers.get('link') ?? ''
  for (const { language } of LANGUAGES) {
    assert.ok(link.includes(`<${shop.origin}/${language}>; rel="alternate"; hreflang="${language}"`), link)
  }
})

test('a page in another language than the reader’s own one leaves no cookie', async () => {
  const response = await open('/fr', { 'accept-language': 'ar' })
  assert.equal(response.headers.get('set-cookie'), null)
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
