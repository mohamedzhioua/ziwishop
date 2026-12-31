import { describe, expect, it } from 'vitest'
import { BUSINESS, type Business } from '../src/business.js'
import { LANGUAGES } from '../src/languages.js'
import { noteEmail } from '../src/mail/note-email.js'

const NUMBER = 'K7MP-3XQ9'
const FACTS: Business = { ...BUSINESS, name: 'Exemple', legalForm: 'SARL', email: 'questions@example.com' }

/** The e-mail with these words of staff, for a buyer who bought in French. */
const withWords = (words: string) => noteEmail({ number: NUMBER, language: 'fr', words }, BUSINESS)
/** What a reader sees: without the signs that have no width. */
const readable = (text: string) => text.replace(/[\u200c\u200e\u200f\u2068\u2069]/g, '')
/** Every link of the HTML, with what it shows. */
const linksOf = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(([, href, shown]) => [href, shown])
/** What a mail program that looks for links by itself could take for one. */
const LOOKS_LIKE_A_LINK = /[\p{L}\p{N}][.@:][\p{L}\p{N}]|\/\//u

describe('the e-mail of a note', () => {
  it('stands in the words of the shop, in French', () => {
    const { subject, text } = noteEmail(
      { number: NUMBER, language: 'fr', words: 'Bonjour Amal,\n\nVotre colis part demain.' },
      FACTS,
    )
    expect(subject).toBe('À propos de votre commande K7MP-3XQ9')
    expect(readable(text).replace(/\u00a0/g, ' ')).toBe(`ZIWI

Un message au sujet de votre commande
Commande K7MP-3XQ9

Bonjour Amal,

Votre colis part demain.

Exemple SARL
E-mail : questions@example.com`)
  })

  it.each([
    ['ar', 'بخصوص طلبك رقم K7MP-3XQ9', 'رسالة بخصوص طلبك', 'rtl'],
    ['en', 'About your order K7MP-3XQ9', 'A message about your order', 'ltr'],
  ] as const)('has the frame of the language of the purchase around the words of staff: %s', (language, ...frame) => {
    const [subject, title, direction] = frame
    const email = noteEmail({ number: NUMBER, language, words: 'Votre colis part demain.' }, BUSINESS)
    expect(email.subject).toBe(subject)
    expect(email.html).toContain(`<html lang="${language}" dir="${direction}">`)
    for (const read of [email.html, email.text]) {
      expect(read).toContain(title)
      expect(read).toContain('Votre colis part demain.')
    }
  })

  it.each(LANGUAGES)(
    'says nothing of what the e-mail of a purchase says: no thanks, no price, no address: %s',
    (language) => {
      const { text } = noteEmail({ number: NUMBER, language, words: 'x' }, BUSINESS)
      expect(readable(text).split('\n').filter(Boolean)).toHaveLength(4)
    },
  )

  it('keeps the lines and the empty lines of whoever wrote it, and lets no text become HTML', () => {
    const { html, text } = withWords('a <b>b</b> & "c"\n\nd')
    expect(html).toContain('a &#60;b&#62;b&#60;/b&#62; &#38; &#34;c&#34;')
    expect(html).not.toContain('<b>')
    expect(text).toContain('a <b>b</b> & "c"\n\nd')
  })

  describe('becomes no link by accident', () => {
    it.each([
      'merci.Nous vous appelons',
      'www.example.com',
      'http://example.com',
      'example.com/suivi',
      '10:30',
      'a@b',
      '//x.example',
    ])('%s', (words) => {
      const { html, text } = withWords(words)
      expect(linksOf(html)).toEqual([])
      const line = text.split('\n').find((line) => readable(line) === words)
      expect(line).toBeDefined()
      expect(line).not.toMatch(LOOKS_LIKE_A_LINK)
      expect(html).toContain(line)
    })

    it.each([
      'https://',
      'https://example',
      // It would show the name of one place and lead to another.
      'https://ziwi.example@win.example/a',
      'xhttps://example.com',
      // A link to the second half would write to somebody else.
      "o'brien@example.com",
      'o\u2019brien@example.com',
    ])('nor what only looks like a whole address: %s', (words) => {
      expect(linksOf(withWords(words).html)).toEqual([])
    })
  })

  describe('has a link where staff mean one', () => {
    it.each([
      ['Suivi : https://track.example.com/a?b=1&c=2.', 'https://track.example.com/a?b=1&c=2'],
      ['(https://track.example.com/a)', 'https://track.example.com/a'],
      // At the end of a line, where most people put it.
      ['Suivi :\nhttps://track.example.com/a', 'https://track.example.com/a'],
      ['تتبع الطرد: https://track.example.com/a، شكرًا', 'https://track.example.com/a'],
    ])('a whole address: %s', (words, address) => {
      const { html, text } = withWords(words)
      const written = address.replace('&', '&#38;')
      expect(linksOf(html)).toEqual([[written, written]])
      // In plain text no sign without width stands in it or right behind it: it would become a part of the address.
      expect(text).toContain(address)
      expect(text.slice(text.indexOf(address) + address.length)).toMatch(/^([.)،\n]|$)/u)
    })

    it.each(["'", '\u2018', '\u2019'])('a whole address behind an apostrophe: %s', (sign) => {
      const address = 'https://track.example.com/a'
      expect(linksOf(withWords(`Suivi : ${sign}${address}`).html)).toEqual([[address, address]])
    })

    it.each(['\u200b', '\u00ad', '\u200d', '\u2060', '\u034f', '\u3164', '\ufe0f'])(
      'a whole address without the signs in it that nobody sees: %j',
      (sign) => {
        const { html, text } = withWords(`Suivi : https://track.${sign}example.com/a${sign}/b${sign} demain`)
        const address = 'https://track.example.com/a/b'
        expect(linksOf(html)).toEqual([[address, address]])
        expect(text).toContain(`${address} demain`)
      },
    )

    it.each(['\u200b', '\u00ad', '\u2060'])(
      'an e-mail address without them, and not only its first half: %j',
      (sign) => {
        const address = 'aide@example.com'
        expect(linksOf(withWords(`Écrivez à ai${sign}de@example.co${sign}m.`).html)).toEqual([
          [`mailto:${address}`, address],
        ])
      },
    )

    it('an e-mail address, letter for letter, so that it can be copied', () => {
      const { html, text } = withWords('Écrivez à aide@example.com.')
      expect(linksOf(html)).toEqual([['mailto:aide@example.com', 'aide@example.com']])
      expect(text).toContain('aide@example.com.')
    })

    it('and beside it everything else stays without one', () => {
      const { html, text } = withWords('win.example https://track.example.com/a win.example')
      expect(linksOf(html)).toHaveLength(1)
      expect(text).not.toContain('win.example')
      expect(readable(text)).toContain('win.example https://track.example.com/a win.example')
    })
  })

  it('a sign that turns the direction turns nothing behind it, and French words turn no Arabic frame', () => {
    const { html, text } = noteEmail(
      { number: NUMBER, language: 'ar', words: 'Votre \u202ecolis\u2067 part' },
      BUSINESS,
    )
    expect(html).toContain('\u2068Votre colis part\u2069')
    for (const read of [html, text]) {
      expect(read).not.toMatch(/[\u202a-\u202e\u2066\u2067]/)
      expect(read.split('\u2068')).toHaveLength(read.split('\u2069').length)
    }
  })
})
