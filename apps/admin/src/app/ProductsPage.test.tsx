import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { AdminProductList } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

const fetchStub = vi.fn<(request: Request) => Promise<Response>>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchStub)
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  fetchStub.mockReset()
  vi.unstubAllGlobals()
})

/** The page asked for, out of three, with one product that has no price. */
function answer(request: Request) {
  const page = Number(new URL(request.url).searchParams.get('page'))
  const texts = (name: string) =>
    (['ar', 'fr', 'en'] as const).map((language) => ({
      language,
      name: language === 'en' ? name : null,
      description: null,
    }))
  const variants = [{ id: `variant-${page}`, size: 'M', code: `CODE-${page}`, price: null }]
  const colours = [{ address: `product-${page}-navy`, texts: texts('Navy'), variants }]
  const products = [{ id: `product-${page}`, texts: texts(`Product ${page}`), colours }]
  return Response.json({ products, page, size: 24, total: 60, mainLanguage: 'en' } satisfies AdminProductList)
}

describe.each(Object.keys(languages) as Language[])('the list of products in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const status = () => screen.getByRole('status').textContent
  const link = (name: 'previous' | 'next') => screen.queryByRole('link', { name: t(`List.${name}`) })

  function openList(address = '/products') {
    rememberLanguage(language)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [address] }))} />)
  }

  test('opens from the menu, and says that a variant has no price', async () => {
    fetchStub.mockImplementation((request) => Promise.resolve(answer(request)))
    openList('/orders')
    fireEvent.click(await screen.findByRole('link', { name: t('Menu.products') }))

    expect((await screen.findByText('CODE-1')).closest('tr')?.lastElementChild?.textContent).toBe(t('Products.noPrice'))
  })

  test('has one row for a colour without a size, and says so', async () => {
    fetchStub.mockImplementation(async (request) => {
      const list = (await answer(request).json()) as AdminProductList
      const [product] = list.products
      const [navy] = product!.colours
      const colours = [{ ...navy!, address: null, variants: [] }, navy!]
      return Response.json({ ...list, products: [{ ...product!, colours }] } satisfies AdminProductList)
    })
    openList()

    const name = language === 'en' ? 'Navy' : `Navy${t('Products.notTranslated')}`
    const rows = (await screen.findAllByRole('rowheader', { name: /^Navy/ })).map((head) => head.closest('tr')!)
    expect(rows.map(({ textContent }) => textContent)).toEqual([
      `${name}${t('Products.noSizes')}`,
      `${name}MCODE-1${t('Products.noPrice')}`,
    ])
    // It is as wide as the others.
    expect([...rows[0]!.cells].reduce((width, { colSpan }) => width + colSpan, 0)).toBe(4)
  })

  test('leads from page to page, and keeps the rows of the page before while it waits', async () => {
    fetchStub.mockImplementation((request) => Promise.resolve(answer(request)))
    openList('/products?page=2')
    expect(await screen.findByText('CODE-2')).toBeDefined()
    expect(status()).toBe(t('List.page', { page: 2, pages: 3 }))
    expect(link('previous')?.getAttribute('href')).toBe('/products?page=1')

    let arrive = () => {}
    fetchStub.mockImplementation((request) => new Promise((done) => (arrive = () => done(answer(request)))))
    fireEvent.click(link('next')!)
    expect(await screen.findByText(t('List.loading'))).toBeDefined()
    expect(screen.getByText('CODE-2')).toBeDefined()

    act(() => arrive())
    expect(await screen.findByText('CODE-3')).toBeDefined()
    expect(screen.queryByText('CODE-2')).toBeNull()
    expect(status()).toBe(t('List.page', { page: 3, pages: 3 }))
    expect(link('next')).toBeNull()
  })

  test('says when a page could not be loaded; Try again asks again and keeps its place meanwhile', async () => {
    const tryAgain = () => screen.queryByRole('button', { name: t('List.tryAgain') })
    fetchStub.mockImplementation((request) => Promise.resolve(answer(request)))
    openList()
    expect(await screen.findByText('CODE-1')).toBeDefined()

    fetchStub.mockRejectedValue(new TypeError('Failed to fetch'))
    fireEvent.click(link('next')!)
    expect(await screen.findByText(t('List.failed'))).toBeDefined()
    expect(screen.queryByRole('table')).toBeNull()

    let arrive = () => {}
    fetchStub.mockImplementation((request) => new Promise((done) => (arrive = () => done(answer(request)))))
    const button = tryAgain()
    fireEvent.click(button!)
    expect(await screen.findByText(t('List.loading'))).toBeDefined()
    expect(tryAgain()).toBe(button)

    act(() => arrive())
    expect(await screen.findByText('CODE-2')).toBeDefined()
    expect(tryAgain()).toBeNull()
  })
})
