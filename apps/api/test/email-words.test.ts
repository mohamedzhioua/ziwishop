import { describe, expect, it } from 'vitest'
import { BUSINESS, type Business } from '../src/business.js'
import { LANGUAGES } from '../src/languages.js'
import { orderEmail, type OrderInEmail } from '../src/mail/order-email.js'

/** Nobody is called so, and none of these exists. */
const ORDER: OrderInEmail = {
  number: 'K7MP-3XQ9',
  page: 'https://shop.example/my-shop/tn/fr/order',
  country: 'tn',
  language: 'fr',
  currency: 'TND',
  lines: [
    { name: 'Chemise', colour: 'Bleu', size: 'M', pieces: 2, price: 89_000, discount: 0 },
    { name: 'Manteau', colour: 'Marine', size: 'L', pieces: 1, price: 199_000, discount: 19_000 },
  ],
  delivery: 7_000,
  way: 'cash',
  waitsForCall: true,
  returnDays: 30,
  returnFee: 0,
  address: {
    name: 'Amal Exemple',
    phone: '+216 00 000 000',
    addressLine1: '12 rue Exemple',
    addressLine2: null,
    postcode: null,
    town: 'Exempleville',
  },
}
const FACTS: Business = {
  name: 'Exemple',
  legalForm: 'SARL',
  registration: 'R-0000',
  vatNumber: 'V-0000',
  address: '1 rue Exemple, Exempleville',
  email: 'questions@example.com',
  phone: '+216 00 000 001',
}

/** The words that a reader sees, without what closes a name off. */
const readable = (text: string) => text.replace(/[\u200e\u200f\u2068\u2069]/g, '')
/** What is in the HTML beside its tags, and where its links lead. */
const seenIn = (html: string) =>
  readable(html)
    .replace(/<a href="([^"]*)"/g, '$1<a ')
    .replace(/<title>.*<\/title>/, '')
    .replace(/<[^>]*>/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

describe('the words of the e-mail', () => {
  it('in French', () => {
    // The spaces that never break are looked at below.
    expect(readable(orderEmail(ORDER, FACTS).text).replace(/[\u00a0\u202f]/g, ' ')).toBe(`ZIWI

Merci pour votre commande
Commande K7MP-3XQ9

Nous avons bien reçu votre commande. Nous vous appellerons pour la confirmer avant d’expédier votre colis.

Suivre votre commande : https://shop.example/my-shop/tn/fr/order
Il vous faudra le numéro de la commande et cette adresse e-mail.

Votre commande
- Chemise
  Bleu, taille M
  2 × 89,000 DT = 178,000 DT
- Manteau
  Marine, taille L
  1 × 199,000 DT = 180,000 DT

Articles : 358,000 DT
Livraison : 7,000 DT
Total : 365,000 DT

Vous réglerez 365,000 DT en espèces à la livraison.

Adresse de livraison
Amal Exemple
12 rue Exemple
Exempleville
+216 00 000 000

Vous avez 30 jours après la réception de votre colis pour nous retourner un article. Le retour est gratuit.

Exemple SARL
1 rue Exemple, Exempleville
N° d’immatriculation : R-0000
N° de TVA : V-0000
E-mail : questions@example.com
Téléphone : +216 00 000 001`)
  })

  it.each(LANGUAGES)('says the same in the HTML as in the plain text: %s', (language) => {
    const { html, text } = orderEmail({ ...ORDER, language }, FACTS)
    for (const line of seenIn(html)) expect(readable(text)).toContain(line)
    for (const line of readable(text).split('\n')) {
      const pieces = line.split(/^- | = |(?<=:) /).map((piece) => piece.trim())
      for (const piece of pieces) expect(seenIn(html).join('\n')).toContain(piece.replace(/\s?:$/, ''))
    }
  })

  it.each(LANGUAGES)('invents nothing about the business: an empty fact is left out with its words: %s', (language) => {
    const only = { ...BUSINESS, name: 'Exemple', email: 'questions@example.com' }
    const without = readable(orderEmail({ ...ORDER, language }).text).split('\n\n')
    const some = readable(orderEmail({ ...ORDER, language }, only).text).split('\n\n')
    expect(some.slice(0, -1)).toEqual(without)
    expect(some.at(-1)!.split('\n')).toEqual(['Exemple', expect.stringMatching(/ questions@example\.com$/)])
  })

  it('until the owner gives the facts, all of them are empty', () => {
    expect(Object.values(BUSINESS).filter(Boolean)).toEqual([])
  })

  it.each(LANGUAGES)(
    'has no picture, and one link: to the page of the order, with nothing of it inside: %s',
    (language) => {
      const { html, text } = orderEmail({ ...ORDER, language }, FACTS)
      expect(html).not.toMatch(/<img|url\(|src=/)
      expect(html.match(/<a |href=[^ >]*/g)).toEqual(['<a ', `href="${ORDER.page}"`])
      // A mail program takes what follows an address on its line for a part of it.
      expect(text.match(/https?:.*/g)).toEqual([ORDER.page])
    },
  )

  it('has the signs of each language', () => {
    const [ar, fr, en] = LANGUAGES.map((language) => {
      const { subject, text } = orderEmail({ ...ORDER, language, returnFee: 5_000 }, FACTS)
      return `${subject}\n${text}`
    })
    expect(fr).not.toMatch(/[^\u00a0\u202f][;:?!](?=\s|$)/m)
    expect(ar).not.toMatch(/[,;?](?=\s)(?! Exempleville)/)
    for (const text of [ar, fr, en]) expect(text).not.toContain("'")
  })

  it.each([
    [1, 'يوم واحد'],
    [2, 'يومين'],
    [3, '3 أيام'],
    [10, '10 أيام'],
    [11, '11 يومًا'],
    [30, '30 يومًا'],
    [100, '100 يوم'],
    [103, '103 أيام'],
  ])('counts %i as Arabic does', (returnDays, days) => {
    expect(orderEmail({ ...ORDER, language: 'ar', returnDays }).text).toContain(`خلال ${days} من يوم استلام الطرد.`)
  })

  it('leaves out what nobody had said: a rule for returns, a call that was made', () => {
    const { text } = orderEmail({ ...ORDER, language: 'en', returnDays: 0, waitsForCall: false })
    expect(text).not.toMatch(/return|call you/)
  })

  it.each([
    ['tn', 'ar', '‏365,000 د.ت.'],
    ['fr', 'fr', '3 650,00 €'],
    ['gb', 'en', '£3,650.00'],
  ] as const)('writes an amount as the shop does in %s', (country, language, total) => {
    const currency = { tn: 'TND', fr: 'EUR', gb: 'GBP' }[country]
    const { text } = orderEmail({ ...ORDER, country, language, currency })
    expect(readable(text).replace(/\s/gu, ' ')).toContain(readable(total))
  })
})
