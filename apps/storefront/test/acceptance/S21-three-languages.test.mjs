// S21: the whole shop front in Arabic, French and English, each at its own address; Arabic reads from right to left. Every
// country offers all three.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

import { startShop } from '../shop.mjs'

const LANGUAGES = [
  { language: 'ar', dir: 'rtl', title: 'معاطف الشتاء', notFound: 'لم نجد هذه الصفحة' },
  { language: 'fr', dir: 'ltr', title: 'Manteaux d’hiver', notFound: 'Cette page est introuvable' },
  { language: 'en', dir: 'ltr', title: 'Winter coats', notFound: 'We cannot find this page' },
]
const PLACES = ['tn', 'fr', 'gb'].flatMap((country) =>
  LANGUAGES.map((each) => ({
    ...each,
    home: `/ziwi/${country}/${each.language}`,
    lang: `${each.language}-${country.toUpperCase()}`,
  })),
)

let shop
before(async () => {
  shop = await startShop()
})
after(() => shop?.stop())

const open = (address, headers = {}, redirect = 'manual') => fetch(`${shop.origin}${address}`, { headers, redirect })
function hasFrame(html, { lang, dir }) {
  assert.match(html, new RegExp(`<html[^>]* lang="${lang}" dir="${dir}"`))
  assert.equal(html.match(/<html/g).length, 1, 'the page has more than one <html>')
}
/** The same path in every country and language, each link in its own language. The one that is open is marked. */
function leadsToAll(html, here, path = '') {
  const links = html.match(/<a [^>]*>/g)
  for (const { home, language } of PLACES) {
    const link = links.find((tag) => tag.includes(` href="${home}${path}"`) && tag.includes(` lang="${language}"`))
    assert.ok(link, `no link to ${home}${path}`)
    assert.equal(link.includes(' aria-current="true"'), home === here.home, `the mark of ${home}`)
  }
}

for (const place of PLACES) {
  const { home } = place

  test(`${home} answers in its language and direction, and leads to all the others`, async () => {
    const response = await open(home)
    const html = await response.text()

    assert.equal(response.status, 200)
    hasFrame(html, place)
    assert.match(html, new RegExp(`<h1[^>]*>${place.title}</h1>`))
    leadsToAll(html, place)
  })

  // The third one was cut off in the middle of a letter, as happens to an Arabic address in a chat.
  for (const address of ['no-such-page', 'no-such-file.txt', '%D9%8']) {
    test(`${home}/${address}: an unknown address answers 404 in its language`, async () => {
      const response = await open(`${home}/${address}`, {}, 'follow')
      const html = await response.text()

      assert.equal(response.status, 404)
      hasFrame(html, place)
      assert.match(html, new RegExp(`<h1[^>]*>${place.notFound}</h1>`))
      leadsToAll(html, place, `/${address.replaceAll('%', '%25')}`)
    })
  }
}

test('a page in another language than the reader’s own one leaves no cookie, and its head names no other address', async () => {
  const { headers } = await open('/ziwi/fr/fr', { 'accept-language': 'ar' })
  assert.equal(headers.get('set-cookie'), null)
  // The other countries and languages of a page stand in the list for search engines alone (S22).
  assert.doesNotMatch(headers.get('link') ?? '', /hreflang/)
})
