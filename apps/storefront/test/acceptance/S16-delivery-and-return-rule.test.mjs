// S16: the cost of delivery and the return rule of the page's country stand on the page of a product. This reads the page as
// the server sends it, so all of it is there without a script. Staff type both in the admin; here its route takes them.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { after, before, describe, test } from 'node:test'

import { startApi } from '../../../api/test/support/running-api.mjs'
import { asRead, setCountry } from '../bag.mjs'
import { startShop } from '../shop.mjs'

// A kept page outlives a restart of the shop. A new word in each run gives addresses that nobody has asked for.
const word = randomBytes(4).toString('hex')
const navy = `/products/merino-crew-neck-${word}-navy`
const sand = `/products/merino-crew-neck-${word}-sand`
const white = `/products/${encodeURIComponent(`kaftan-قفطان-${word}-white`)}`
const WORDS = {
  ar: { title: 'التوصيل والإرجاع', delivery: 'التوصيل', returns: 'الإرجاع' },
  fr: { title: 'Livraison et retours', delivery: 'Livraison', returns: 'Retours' },
  en: { title: 'Delivery and returns', delivery: 'Delivery', returns: 'Returns' },
}

const api = await startApi()

describe('the delivery and the return rule', { skip: api === null && 'no database answers' }, () => {
  let shop
  before(async () => {
    shop = await startShop({ API_URL: api.origin })
    await api.fill('first', word)
    await api.fill('second', word)
  })
  after(async () => {
    shop?.stop()
    await api.close()
  })

  async function open(path) {
    const response = await fetch(shop.origin + '/ziwi' + path)
    assert.equal(response.status, 200, path)
    return (await response.text()).replaceAll(/<script[\s\S]*?<\/script>/g, '')
  }
  /** What stands under the title, a line for each: its name and what it says. */
  function linesUnder(html, title) {
    const [, list] = html.match(new RegExp(`<h2[^>]*>${title}</h2><dl[^>]*>(.*?)</dl>`, 's')) ?? []
    return [...(list ?? '').matchAll(/<dt[^>]*>(.*?)<\/dt>.*?<dd[^>]*>(.*?)<\/dd>/gs)].map(([, name, says]) => [
      asRead(name),
      asRead(says),
    ])
  }
  async function says(home, address, delivery, returns) {
    const words = WORDS[home.split('/')[2]]
    assert.deepEqual(
      linesUnder(await open(home + address), words.title),
      [
        [words.delivery, delivery],
        [words.returns, returns],
      ],
      home,
    )
  }

  test('each shows only what the API says', async () => {
    // Nobody has typed anything yet: the page says nothing about it and leaves no empty place.
    for (const [home, { title, delivery, returns }] of [
      ['/gb/ar', WORDS.ar],
      ['/gb/fr', WORDS.fr],
      ['/gb/en', WORDS.en],
    ]) {
      const html = await open(home + navy)
      for (const text of [title, `>${delivery}<`, `>${returns}<`]) assert.ok(!html.includes(text), `${home}: ${text}`)
      assert.doesNotMatch(html, /<(section|dl|dt|dd)[^>]*><\/\1>/, `${home}: an empty place`)
    }

    // It costs something, but nothing from an amount on, and a return has a fee.
    const first = { delivery: 7_000, freeFrom: 150_000, returnDays: 15, returnFee: 5_000 }
    let version = await setCountry(api, 'tn', first)
    await says(
      '/tn/ar',
      navy,
      '7,000 د.ت. – مجاني للطلبات بقيمة 150,000 د.ت. أو أكثر',
      'مدة الإرجاع: 15 يومًا من يوم استلام الطرد. تكلفة الإرجاع 5,000 د.ت. على حسابك.',
    )
    await says(
      '/tn/fr',
      navy,
      '7,000 DT, offerte dès 150,000 DT d’achat',
      'Vous avez 15 jours après la réception de votre colis pour renvoyer un article. Le retour vous coûte 5,000 DT.',
    )
    await says(
      '/tn/en',
      navy,
      'TND 7.000, free on orders of TND 150.000 or more',
      'You have 15 days from the day your parcel arrives to send something back. It costs you TND 5.000.',
    )

    // It never becomes free, one day, and a return costs nothing.
    version = await setCountry(api, 'tn', { delivery: 7_000, freeFrom: null, returnDays: 1, version })
    await says('/tn/ar', sand, '7,000 د.ت.', 'مدة الإرجاع: يوم واحد من يوم استلام الطرد. الإرجاع مجاني.')
    await says(
      '/tn/fr',
      sand,
      '7,000 DT',
      'Vous avez 1 jour après la réception de votre colis pour renvoyer un article. Le retour est gratuit.',
    )
    await says(
      '/tn/en',
      sand,
      'TND 7.000',
      'You have 1 day from the day your parcel arrives to send something back. It costs you nothing.',
    )

    // Every delivery is free: there is no price and no amount to reach.
    await setCountry(api, 'tn', { delivery: 7_000, freeFrom: 0, returnDays: 15, version })
    await says('/tn/ar', white, 'مجاني لكل الطلبات', 'مدة الإرجاع: 15 يومًا من يوم استلام الطرد. الإرجاع مجاني.')
    await says(
      '/tn/fr',
      white,
      'Offerte pour toutes les commandes',
      'Vous avez 15 jours après la réception de votre colis pour renvoyer un article. Le retour est gratuit.',
    )
    await says(
      '/tn/en',
      white,
      'Free on every order',
      'You have 15 days from the day your parcel arrives to send something back. It costs you nothing.',
    )

    // Another country has its own, also while nobody can buy there.
    await setCountry(api, 'fr', { delivery: 495, freeFrom: 10_000, returnDays: 15, returnFee: 350 })
    await says(
      '/fr/fr',
      navy,
      '4,95 €, offerte dès 100,00 € d’achat',
      'Vous avez 15 jours après la réception de votre colis pour renvoyer un article. Le retour vous coûte 3,50 €.',
    )
  })
})
