import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import type { AdminProductList } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductsPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const list: AdminProductList = { products: [], page: 1, size: 24, total: 0, mainLanguage: 'en' }
const text = '\ufeffcode;name:ar\r\nA-1;معطف\r\n'
const csv = (body: BodyInit = text) => new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8' } })

const askFile = vi.fn<(address: URL, signal: AbortSignal) => Promise<Response>>()
/** Each file that the browser was given, by its name. */
let downloads: { name: string; file: Blob }[]

beforeEach(() => {
  downloads = []
  const files = new Map<string, Blob>()
  vi.stubGlobal('fetch', (request: Request) => {
    const address = new URL(request.url)
    if (address.pathname === '/api/admin/ziwi/products/file') return askFile(address, request.signal)
    return Promise.resolve(Response.json(list))
  })
  vi.stubGlobal('scrollTo', vi.fn())
  // The browser of these tests keeps no files.
  URL.createObjectURL = (file) => {
    const address = `blob:${files.size + 1}`
    files.set(address, file as Blob)
    return address
  }
  URL.revokeObjectURL = (address) => void files.delete(address)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, file: files.get(this.href)! })
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  askFile.mockReset()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A new load begins with this event, and so does a tab that is closed. When a page objects to it, the browser asks. */
const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

describe.each(Object.keys(languages) as Language[])('the file with all products in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts, namespace: 'ProductsFile' })

  async function press(history = createMemoryHistory({ initialEntries: ['/ziwi/products'] })) {
    rememberLanguage(language)
    render(<RouterProvider router={createAppRouter(history)} />)
    const button = await screen.findByRole('button', { name: t('download') })
    fireEvent.click(button)
    return button
  }

  test('is asked for in this language, and downloaded as it came, with the shop and the day in its name', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 5, 23, 30) })
    askFile.mockImplementation(() => Promise.resolve(csv()))
    await press()

    expect(await screen.findByText(t('done', { file: 'ziwi-products-2026-03-05.csv' }))).toBeDefined()
    expect(askFile.mock.calls[0]![0].search).toBe(`?language=${language}`)
    expect(downloads.map(({ name }) => name)).toEqual(['ziwi-products-2026-03-05.csv'])
    // With the mark at its beginning: without it Excel shows no Arabic. `text()` would take it away.
    const bytes = new Uint8Array(await downloads[0]!.file.arrayBuffer())
    expect([...bytes]).toEqual([...new TextEncoder().encode(text)])
  })

  test('is asked for once, however often the button is pressed, and the page says that it waits', async () => {
    let arrive = () => {}
    askFile.mockImplementation(() => new Promise((done) => (arrive = () => done(csv()))))
    const button = await press()
    expect(await screen.findByText(t('working'))).toBeDefined()
    fireEvent.click(button)

    act(() => arrive())
    await vi.waitFor(() => expect(downloads).toHaveLength(1))
    expect(askFile).toHaveBeenCalledTimes(1)
  })

  test('lets the browser ask at a new load while it is on its way, and holds nobody back inside of the shop', async () => {
    const { Menu } = languages[language].texts
    let arrive = () => {}
    askFile.mockImplementation(() => new Promise((done) => (arrive = () => done(csv()))))
    window.history.replaceState(null, '', '/ziwi/products')
    const history = createBrowserHistory()
    try {
      expect(browserAsks()).toBe(false)
      await press(history)
      await screen.findByText(t('working'))
      expect(browserAsks()).toBe(true)

      // The file still comes, whatever page of the shop is open.
      fireEvent.click(screen.getByRole('link', { name: Menu.reports }))
      await screen.findByRole('heading', { level: 1, name: Menu.reports })
      expect(browserAsks()).toBe(true)
      act(() => arrive())
      await vi.waitFor(() => expect(downloads).toHaveLength(1))
      await vi.waitFor(() => expect(browserAsks()).toBe(false))
    } finally {
      history.destroy()
    }
  })

  test.each([
    ['breaks off on its way', () => csv(new ReadableStream({ start: (sent) => sent.error(new TypeError('cut')) }))],
    ['is an error of the API', () => Response.json({ status: 500 }, { status: 500 })],
    [
      'is a page of another program',
      () => new Response('<h1>Hello</h1>', { headers: { 'Content-Type': 'text/html' } }),
    ],
  ])('is not downloaded when the answer %s, and can be asked for again', async (_, answer) => {
    askFile.mockImplementationOnce(() => Promise.resolve(answer())).mockImplementation(() => Promise.resolve(csv()))
    const button = await press()

    expect(await screen.findByText(t('failed'))).toBeDefined()
    expect(downloads).toEqual([])

    fireEvent.click(button)
    await vi.waitFor(() => expect(downloads).toHaveLength(1))
    expect(screen.queryByText(t('failed'))).toBeNull()
  })
})

test('the file with all products has ten minutes, not five seconds', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout')
  askFile.mockImplementation(() => Promise.resolve(csv()))
  render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products'] }))} />)
  fireEvent.click(await screen.findByRole('button', { name: languages.en.texts.ProductsFile.download }))

  await vi.waitFor(() => expect(askFile).toHaveBeenCalled())
  expect(timeout).toHaveBeenLastCalledWith(600_000)
})
