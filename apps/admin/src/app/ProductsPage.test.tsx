import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import type { AdminProductList } from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { priceText } from '../lib/price'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductsPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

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

const currencies = ['TND', 'EUR', 'GBP'] as const

/** The page asked for, out of three, with one product that has no price. Staff have shown it all the same. */
function answer(request: Request) {
  const page = Number(new URL(request.url).searchParams.get('page'))
  const texts = (name: string) =>
    (['ar', 'fr', 'en'] as const).map((language) => ({
      language,
      name: language === 'en' ? name : null,
      description: null,
    }))
  const prices = currencies.map((currency) => ({ currency, amount: null }))
  const variants = [{ id: `variant-${page}`, size: 'M', code: `CODE-${page}`, prices, forSale: true }]
  const missing: AdminProductList['products'][number]['colours'][number]['missing'] = ['size-for-sale']
  const colours = [{ address: `product-${page}-navy`, missing, texts: texts('Navy'), variants }]
  const products = [{ id: `product-${page}`, state: 'in-shop' as const, texts: texts(`Product ${page}`), colours }]
  return Response.json({ products, page, size: 24, total: 60, mainLanguage: 'en' } satisfies AdminProductList)
}

describe.each(Object.keys(languages) as Language[])('the list of products in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const status = () => screen.getByRole('status').textContent
  const link = (name: 'previous' | 'next') => screen.queryByRole('link', { name: t(`List.${name}`) })
  const noPrices = currencies.map((currency) => t('Products.noPrice', { currency })).join('')

  function openList(address = '/products') {
    rememberLanguage(language)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))} />)
  }

  test('begins with what comes before the first product, and says it no longer once there is one', async () => {
    fetchStub.mockImplementation(async (request) => {
      const list = (await answer(request).json()) as AdminProductList
      return Response.json({ ...list, products: [], total: 0 })
    })
    openList()
    expect(await screen.findByText(t('Products.first').replace('\u00a0', ' '))).toBeDefined()
    const steps = screen.getAllByRole('listitem').flatMap((item) => [...item.querySelectorAll('a')])
    expect(steps.slice(-3).map(({ textContent, pathname }) => [textContent, pathname])).toEqual([
      [t('Sizes.title'), '/ziwi/products/sizes'],
      [t('Categories.title'), '/ziwi/content/categories'],
      [t('SizeGuides.title'), '/ziwi/content/size-guides'],
    ])

    cleanup()
    // There are products, and none on this page.
    fetchStub.mockImplementation(async (request) => {
      const list = (await answer(request).json()) as AdminProductList
      return Response.json({ ...list, products: [] })
    })
    openList('/products?page=9')
    await screen.findByText(t('Products.empty'))
    expect(screen.queryByText(t('Products.first').replace('\u00a0', ' '))).toBeNull()
  })

  test('opens from the menu, and shows the price of a variant in each currency, or says that it has none', async () => {
    fetchStub.mockImplementation(async (request) => {
      const list = (await answer(request).json()) as AdminProductList
      list.products[0]!.colours[0]!.variants[0]!.prices = [
        { currency: 'TND', amount: 199_000 },
        { currency: 'EUR', amount: 5990 },
        { currency: 'GBP', amount: null },
      ]
      return Response.json(list)
    })
    openList('/reports')
    fireEvent.click(await screen.findByRole('link', { name: t('Menu.products') }))

    const format = createFormatter({ locale: language })
    const dinars = priceText(format, { currency: 'TND', amount: 199_000 })
    const euros = priceText(format, { currency: 'EUR', amount: 5990 })
    expect((await screen.findByText('CODE-1')).closest('tr')?.lastElementChild?.textContent).toBe(
      `${dinars}${euros}${t('Products.noPrice', { currency: 'GBP' })}`,
    )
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
      `${name}MCODE-1${noPrices}`,
    ])
    // It is as wide as the others.
    expect([...rows[0]!.cells].reduce((width, { colSpan }) => width + colSpan, 0)).toBe(4)
  })

  test('says which word holds for each product, and which size is no longer sold', async () => {
    fetchStub.mockImplementation(async (request) => {
      const list = (await answer(request).json()) as AdminProductList
      const [product] = list.products
      const [navy] = product!.colours
      const gone = { ...navy!, variants: [{ ...navy!.variants[0]!, forSale: false }] }
      const products = (['not-shown', 'in-shop', 'hidden'] as const).map((state) => ({
        ...product!,
        id: state,
        state,
        colours: [gone, navy!],
      }))
      return Response.json({ ...list, products } satisfies AdminProductList)
    })
    openList()

    const table = await screen.findByRole<HTMLTableElement>('table')
    const products = [...table.tBodies].map(({ rows }) => [...rows].map(({ textContent }) => textContent))
    const missing = `${t('Products.missingTexts')}العربيةFrançaisEnglish`
    expect(products.map(([product]) => product)).toEqual([
      `Product 1${t('ProductState.not-shown')}${missing}`,
      // No colour of it has a price: nobody may believe that buyers see it.
      `Product 1${t('ProductState.in-shop')}${t('ProductState.nothingToShow')}${missing}`,
      `Product 1${t('ProductState.hidden')}${missing}`,
    ])
    const name = language === 'en' ? 'Navy' : `Navy${t('Products.notTranslated')}`
    expect(products[0]!.slice(1)).toEqual([
      `${name}MCODE-1${t('Variants.noLongerSold')}${noPrices}`,
      `${name}MCODE-1${noPrices}`,
    ])
  })

  test('leads from page to page, and keeps the rows of the page before while it waits', async () => {
    fetchStub.mockImplementation((request) => Promise.resolve(answer(request)))
    openList('/products?page=2')
    expect(await screen.findByText('CODE-2')).toBeDefined()
    expect(status()).toBe(t('List.page', { page: 2, pages: 3 }))
    expect(link('previous')?.getAttribute('href')).toBe('/ziwi/products?page=1')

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
