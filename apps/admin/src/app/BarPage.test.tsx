import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { Bar, Country, ProblemDetails, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './BarPage'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const ask = vi.fn<() => Promise<Response>>()
const save = vi.fn<(sent: unknown) => Promise<Response>>()

type Given = Partial<Record<Country, Partial<Record<Language, string>>>>
/** The bar as the API gives it. A text that is not given is empty. */
const bar = (version: number, given: Given): Bar => ({
  version,
  countries: (['tn', 'fr', 'gb'] as const).map((country) => ({
    country,
    texts: (['ar', 'fr', 'en'] as const).map((language) => ({ language, text: given[country]?.[language] ?? null })),
  })),
  longest: 30,
  mainLanguage: 'en',
})
const stored = bar(4, { fr: { fr: 'Retours gratuits', en: 'Free returns' } })

const answer = (whole: Bar) => Promise.resolve(Response.json(whole))
function problem(status: 400 | 409, fields: WrongField[]) {
  const type = status === 400 ? '/problems/wrong-value' : '/problems/refused'
  return Promise.resolve(
    Response.json({ type, title: '', status, detail: '', fields } satisfies ProblemDetails, { status }),
  )
}

beforeEach(() => {
  ask.mockImplementation(() => answer(stored))
  vi.stubGlobal('fetch', async (request: Request) => {
    expect(new URL(request.url).pathname).toBe('/api/admin/ziwi/bar')
    return request.method === 'GET' ? ask() : save(await request.json())
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  ask.mockReset()
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the bar on top in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const ofCountry = (country: Country) => within(screen.getByRole('group', { name: t(`Country.${country}`) }))
  const field = (country: Country, language: Language) =>
    ofCountry(country).getByRole<HTMLInputElement>('textbox', { name: languages[language].name })
  const type = (country: Country, language: Language, value: string) =>
    fireEvent.change(field(country, language), { target: { value } })
  /** What a screen reader says of a field after its name. */
  const said = (country: Country, language: Language) =>
    field(country, language)
      .getAttribute('aria-describedby')!
      .split(' ')
      .map((id) => document.getElementById(id)!.textContent)

  async function open() {
    rememberLanguage(reader)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/content'] }))} />)
    fireEvent.click(await screen.findByRole('link', { name: t('Bar.title') }))
    await screen.findByRole('group', { name: t('Country.tn') })
  }

  test('opens from Content with a text for each country in each language, the main one first, and leads back', async () => {
    await open()
    await title(t('Bar.title'))
    for (const [country, texts] of [
      ['tn', ['', '', '']],
      ['fr', ['Free returns', '', 'Retours gratuits']],
      ['gb', ['', '', '']],
    ] as const) {
      const fields = ofCountry(country).getAllByRole<HTMLInputElement>('textbox')
      expect(fields.map(({ lang, dir }) => [lang, dir])).toEqual([
        ['en', 'ltr'],
        ['ar', 'rtl'],
        ['fr', 'ltr'],
      ])
      expect(fields.map(({ value }) => value)).toEqual(texts)
    }
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.content') }))
    await title(t('Menu.content'))
  })

  test('says how many letters are left, and what is missing where the country has a text already', async () => {
    await open()
    expect(said('fr', 'fr')).toEqual([t('Bar.left', { count: 14 })])
    expect(said('fr', 'ar')).toEqual([t('Product.missing'), t('Bar.left', { count: 30 })])
    expect(said('gb', 'ar')).toEqual([t('Bar.left', { count: 30 })])

    // The spaces around a text are not kept, so they do not count.
    type('fr', 'fr', ` ${'é'.repeat(29)} `)
    expect(said('fr', 'fr')).toEqual([t('Bar.left', { count: 1 })])
    type('fr', 'fr', 'é'.repeat(32))
    expect(said('fr', 'fr')).toEqual([t('Bar.tooMany', { count: 2 })])
    // The API counts an emoji as one letter.
    type('fr', 'fr', `${'é'.repeat(29)}😀`)
    expect(said('fr', 'fr')).toEqual([t('Bar.left', { count: 0 })])
  })

  test('sends every text in one save, with the version that was opened', async () => {
    const kept = bar(5, { tn: { ar: 'توصيل مجاني' }, fr: { fr: 'Retours gratuits', en: 'Free returns' } })
    save.mockImplementation(() => answer(kept))
    await open()
    type('tn', 'ar', 'توصيل مجاني')
    press(t('Form.save'))
    await screen.findByText(t('Form.saved'))
    expect(save.mock.calls).toEqual([[{ version: 4, countries: kept.countries }]])
    expect(field('tn', 'ar').value).toBe('توصيل مجاني')

    // The next save goes on from the new version.
    type('tn', 'ar', '')
    press(t('Form.save'))
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.calls[1]![0]).toMatchObject({ version: 5 })
  })

  test('says that a text is too long beside that one, until it is changed', async () => {
    save.mockImplementation(() => problem(400, [{ field: '/countries/1/texts/2/text', code: 'too-long' }]))
    await open()
    type('fr', 'en', 'e'.repeat(31))
    press(t('Form.save'))
    await screen.findByText(t('Form.refused'))
    expect(said('fr', 'en')).toEqual([
      t('Product.mainLanguage'),
      t('Bar.tooMany', { count: 1 }),
      t('FieldCode.too-long'),
    ])
    expect(document.activeElement).toBe(field('fr', 'en'))
    expect(screen.getAllByRole('textbox').filter(({ ariaInvalid }) => ariaInvalid === 'true')).toHaveLength(1)

    type('fr', 'en', 'e'.repeat(30))
    expect(field('fr', 'en').ariaInvalid).toBe('false')
  })

  test('says that somebody else saved it, keeps what was typed, and opens the new one when asked', async () => {
    save.mockImplementation(() => problem(409, [{ field: '/version', code: 'changed' }]))
    await open()
    type('gb', 'en', 'Mine')
    press(t('Form.save'))
    await screen.findByText(t('Form.changed'))
    expect(field('gb', 'en').value).toBe('Mine')

    ask.mockImplementation(() => answer(bar(5, { gb: { en: 'Theirs' } })))
    press(t('Form.openNew'))
    await vi.waitFor(() => expect(field('gb', 'en').value).toBe('Theirs'))
  })
})
