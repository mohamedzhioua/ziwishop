import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './HomePage'
import './ProductsPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const fetchStub = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchStub)
  // The router scrolls to the top after a page change; jsdom cannot scroll.
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  fetchStub.mockReset()
  vi.unstubAllGlobals()
})

const pathOf = (input: Parameters<typeof fetch>[0]) => new URL(new Request(input).url).pathname

function healthAnswers(version: string) {
  // The other parts of Home get no answer here. `HomePage.test.tsx` has them.
  fetchStub.mockImplementation((input) =>
    pathOf(input) === '/api/health/live'
      ? Promise.resolve(Response.json({ status: 'ok', version }))
      : new Promise(() => {}),
  )
}

describe.each(Object.keys(languages) as Language[])('in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })

  function openAdmin(path = '/') {
    rememberLanguage(language)
    const history = createMemoryHistory({ initialEntries: [`/ziwi${path}`] })
    render(<RouterProvider router={createAppRouter(history)} />)
  }

  test('the menu shows the eight entries in order', async () => {
    healthAnswers('1.2.3')
    openAdmin()

    const nav = await screen.findByRole('navigation', { name: t('Shell.menu') })
    const labels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent)

    const { home, orders, products, customers, discounts, content, reports, settings } = languages[language].texts.Menu
    expect(labels).toEqual([home, orders, products, customers, discounts, content, reports, settings])
  })

  test('choosing Discounts shows the Discounts page and its step', async () => {
    healthAnswers('1.2.3')
    openAdmin()

    fireEvent.click(await screen.findByRole('link', { name: t('Menu.discounts') }))

    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.discounts') })).toBeDefined()
    expect(screen.getByText(t('Page.planned', { step: 6 }))).toBeDefined()
  })

  test('on a phone one button opens the menu; Escape or a choice closes it', async () => {
    healthAnswers('1.2.3')
    openAdmin()
    const button = await screen.findByRole('button', { name: t('Shell.openMenu') })
    const expanded = () => button.getAttribute('aria-expanded')
    expect(expanded()).toBe('false')

    fireEvent.click(button)
    expect(expanded()).toBe('true')
    fireEvent.keyDown(button, { key: 'Escape' })
    expect(expanded()).toBe('false')

    fireEvent.click(button)
    const reports = screen.getByRole('link', { name: t('Menu.reports') })
    reports.focus()
    fireEvent.click(reports)
    await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })
    expect(expanded()).toBe('false')
    // The link is hidden now. Whoever stays after the question of a form needs the keyboard somewhere.
    expect(document.activeElement).toBe(button)
  })

  test('Home shows the version when the API answers', async () => {
    healthAnswers('1.2.3')
    openAdmin()

    expect(await screen.findByText(t('ApiStatus.running', { version: '1.2.3' }))).toBeDefined()
    const asked = fetchStub.mock.calls.filter(([input]) => pathOf(input) === '/api/health/live')
    expect(asked.map(([input, init]) => new Request(input, init).method)).toEqual(['GET'])
  })

  test('Home shows a loading state until the API answers', async () => {
    fetchStub.mockImplementation(() => new Promise(() => {}))
    openAdmin()

    expect(await screen.findByText(t('ApiStatus.checking'))).toBeDefined()
  })

  test('Home says when the API is not reachable, and Try again asks again', async () => {
    fetchStub.mockRejectedValue(new TypeError('Failed to fetch'))
    openAdmin()

    expect(await screen.findByText(t('ApiStatus.notReachable'))).toBeDefined()

    healthAnswers('1.2.3')
    const status = within(screen.getByRole('region', { name: t('ApiStatus.title') }))
    fireEvent.click(status.getByRole('button', { name: t('ApiStatus.tryAgain') }))

    expect(await screen.findByText(t('ApiStatus.running', { version: '1.2.3' }))).toBeDefined()
    expect(screen.queryByText(t('ApiStatus.notReachable'))).toBeNull()
  })

  test('Home says not reachable when the API answers with an error', async () => {
    fetchStub.mockImplementation(() => Promise.resolve(Response.json({ message: 'down' }, { status: 503 })))
    openAdmin()

    expect(await screen.findByText(t('ApiStatus.notReachable'))).toBeDefined()
  })

  test('an unknown address says that there is no such page', async () => {
    openAdmin('/no-such-page')

    expect(await screen.findByRole('heading', { level: 1, name: t('Page.notFound') })).toBeDefined()
  })
})
