import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { ProblemDetails, SizeList, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './SizesPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const save = vi.fn<(sent: unknown) => Promise<Response>>()

const inEach = (ar: string | null, fr: string | null, en: string | null) => [
  { language: 'ar' as const, name: ar },
  { language: 'fr' as const, name: fr },
  { language: 'en' as const, name: en },
]
const medium = { id: 'id-medium', version: 3, name: 'M', texts: inEach(null, null, null) }
const oneSize = { id: 'id-one', version: 1, name: 'One size', texts: inEach('مقاس واحد', 'Taille unique', null) }

const answer = (...sizes: SizeList['sizes']) => Promise.resolve(Response.json({ sizes } satisfies SizeList))
const refuse = (...fields: WrongField[]) =>
  Promise.resolve(
    Response.json({ type: '/problems/refused', title: '', status: 409, detail: '', fields } satisfies ProblemDetails, {
      status: 409,
    }),
  )

beforeEach(() => {
  vi.stubGlobal('fetch', async (request: Request) =>
    request.method === 'PUT' ? save(await request.json()) : answer(medium, oneSize),
  )
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  save.mockReset()
  vi.unstubAllGlobals()
})

// What holds for the whole list stands in SizesPage.test.tsx.
describe.each(Object.keys(languages) as Language[])('the names of a size in each language, in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const line = (place: number) =>
    [...document.querySelectorAll('summary')].find(({ textContent }) =>
      textContent.startsWith(t('Sizes.names', { place })),
    )!
  const part = (place: number) => line(place).parentElement as HTMLDetailsElement
  const field = (place: number, name: string) => within(part(place)).getByLabelText<HTMLInputElement>(name)
  const type = (place: number, name: string, value: string) =>
    fireEvent.change(field(place, name), { target: { value } })
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  beforeEach(async () => {
    rememberLanguage(language)
    const history = createMemoryHistory({ initialEntries: ['/ziwi/products/sizes'] })
    render(<RouterProvider router={createAppRouter(history)} />)
    await screen.findByDisplayValue('M')
  })

  test('stay closed for who types S, M and L, and the ones that are there stand on the line', () => {
    expect([part(1).open, part(2).open]).toEqual([false, false])
    expect(line(1).textContent).toBe(t('Sizes.names', { place: 1 }))
    expect([...line(2).querySelectorAll('bdi')].map(({ lang, textContent }) => [lang, textContent])).toEqual([
      ['ar', 'مقاس واحد'],
      ['fr', 'Taille unique'],
    ])
  })

  test('are typed each in its own direction and go out with the list', async () => {
    const kept = { ...medium, version: 4, texts: inEach(null, 'Moyen', null) }
    save.mockImplementation(() => answer(kept, oneSize))
    expect(['العربية', 'Français', 'English'].map((name) => field(1, name).dir)).toEqual(['rtl', 'ltr', 'ltr'])
    type(1, 'Français', 'Moyen')
    press(t('Form.save'))

    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    expect(save.mock.calls).toEqual([[{ sizes: [{ ...medium, texts: inEach(null, 'Moyen', null) }, oneSize] }]])
    expect(line(1).textContent).toContain('Moyen')
  })

  test('go out in all three languages for a new size as soon as one is typed', async () => {
    save.mockImplementation(() => answer(medium, oneSize))
    press(t('Sizes.add'))
    fireEvent.change(screen.getByLabelText(t('Sizes.size', { place: 3 })), { target: { value: 'XL' } })
    type(3, 'العربية', 'كبير جدًا')
    press(t('Form.save'))

    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce())
    expect(save.mock.calls[0]).toEqual([
      { sizes: [medium, oneSize, { name: 'XL', texts: inEach('كبير جدًا', null, null) }] },
    ])
  })

  test('open by themselves when one is refused, with the keyboard in that field', async () => {
    save.mockImplementation(() => refuse({ field: '/sizes/0/texts/1/name', code: 'taken' }))
    type(1, 'Français', 'taille unique')
    press(t('Form.save'))

    expect(await screen.findByText(t('FieldCode.taken'))).toBeDefined()
    expect([part(1).open, part(2).open]).toEqual([true, false])
    expect(document.activeElement).toBe(field(1, 'Français'))
    // The shared name has nothing wrong.
    expect(screen.getByLabelText(t('Sizes.size', { place: 1 })).getAttribute('aria-invalid')).toBe('false')

    type(1, 'Français', 'Moyen')
    expect(screen.queryByText(t('FieldCode.taken'))).toBeNull()
  })

  test('go with their size to another place', () => {
    press(t('Sizes.down', { place: 1 }))
    expect(line(1).textContent).toContain('Taille unique')
    expect(line(2).textContent).toBe(t('Sizes.names', { place: 2 }))
  })
})
