// D22: the admin in the same three languages, changed from its top bar.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createAppRouter } from '../app/router'

beforeEach(() => {
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ status: 'ok', version: '1.2.3' })))
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
  vi.unstubAllGlobals()
})

function openAdmin(...browserLanguages: string[]) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(browserLanguages)
  render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi'] }))} />)
}
const title = (name: string) => screen.findByRole('heading', { level: 1, name })
const page = () => {
  const { lang, dir } = document.documentElement
  return { lang, dir, title: document.title }
}

test('the top bar changes the language and the admin remembers it', async () => {
  openAdmin('en-US', 'en')
  await title('Home')
  expect(page()).toEqual({ lang: 'en', dir: 'ltr', title: 'ziwi | ZIWI admin' })

  fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'ar' } })
  await title('الرئيسية')
  expect(page()).toEqual({ lang: 'ar', dir: 'rtl', title: 'ziwi | إدارة ZIWI' })

  cleanup()
  openAdmin('en-US', 'en')
  await title('الرئيسية')
  expect(page().dir).toBe('rtl')

  fireEvent.change(screen.getByRole('combobox', { name: 'اللغة' }), { target: { value: 'fr' } })
  await title('Accueil')
  expect(page()).toEqual({ lang: 'fr', dir: 'ltr', title: 'ziwi | Admin ZIWI' })
})

test('a browser that refuses to remember still opens the admin and changes its language', async () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Access is denied for this document.', 'SecurityError')
  })
  openAdmin('en')
  await title('Home')

  fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'fr' } })
  await title('Accueil')
})

test('at first it opens in the language of the browser, and in English when that is none of the three', async () => {
  openAdmin('de-DE', 'fr-CA', 'en')
  await title('Accueil')

  cleanup()
  openAdmin('de-DE')
  await title('Home')
})
