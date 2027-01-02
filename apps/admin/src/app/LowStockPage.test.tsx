import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { LowStockList, LowStockVariant, ProblemDetails } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './LowStockPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

// The list of low stock. That a list waits, fails and is asked again stands in ProductsPage.test.tsx: both use List.tsx.

const names = (name: string, arabic: string | null = null) => [
  { language: 'ar' as const, name: arabic },
  { language: 'fr' as const, name: null },
  { language: 'en' as const, name },
]
const variant = (size: string, pieces: number, lowLevel: number): LowStockVariant => ({
  variantId: `id-${size}`,
  productId: 'id-kaftan',
  productTexts: names('Kaftan', 'قفطان'),
  colourTexts: names('Navy'),
  size,
  code: `KFT-${size}`,
  pieces,
  promised: 0,
  lowLevel,
})

const answers = vi.fn<(page: string | null) => Partial<LowStockList> | ProblemDetails>()

beforeEach(() => {
  vi.stubGlobal('fetch', ({ url }: Request) => {
    const { pathname, searchParams } = new URL(url)
    if (pathname !== '/api/admin/ziwi/low-stock') return Promise.resolve(Response.json({ products: [], total: 0 }))
    const answer = answers(searchParams.get('page'))
    const list = { page: 1, size: 24, total: 0, variants: [], mainLanguage: 'en' } satisfies LowStockList
    return Promise.resolve(
      'status' in answer ? Response.json(answer, { status: answer.status }) : Response.json({ ...list, ...answer }),
    )
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  answers.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the list of low stock in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const status = () => screen.getByRole('status').textContent

  function open(address = '/products/low-stock') {
    rememberLanguage(language)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))} />)
  }

  test('opens from the products, says which sizes are low, and leads from each to where its pieces are typed', async () => {
    answers.mockReturnValue({ total: 2, variants: [variant('S', 0, 2), variant('M', 1200, 1500)] })
    open('/products')
    fireEvent.click(await screen.findByRole('link', { name: t('LowStock.title') }))

    const table = within(await screen.findByRole('table', { name: t('LowStock.title') }))
    const [head, ...rows] = table.getAllByRole('row').map((row) => [...row.children])
    expect(head!.map(({ textContent }) => textContent)).toEqual([
      t('LowStock.product'),
      t('Products.size'),
      t('Products.code'),
      t('Stock.pieces'),
      t('LowStock.lowLevel'),
    ])
    const name = language === 'ar' ? 'قفطان' : 'Kaftan'
    const written = (number: number) => new Intl.NumberFormat(language, { numberingSystem: 'latn' }).format(number)
    expect(rows.map((cells) => cells.map(({ textContent }) => textContent))).toEqual([
      [`${name}Navy`, 'S', 'KFT-S', '0', '2'],
      [`${name}Navy`, 'M', 'KFT-M', written(1200), written(1500)],
    ])
    expect(table.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      [name, '/ziwi/products/id-kaftan#stock'],
      [name, '/ziwi/products/id-kaftan#stock'],
    ])
    expect(status()).toBe(t('List.page', { page: 1, pages: 1 }))

    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
    await screen.findByRole('heading', { level: 1, name: t('Menu.products') })
  })

  test('says that nothing is low, which is another thing than a page after the last one', async () => {
    answers.mockReturnValue({})
    open()
    expect(await screen.findByText(t('LowStock.none'))).toBeDefined()
    expect(status()).toBe(t('LowStock.none'))
    expect(screen.queryByRole('table')).toBeNull()

    cleanup()
    answers.mockReturnValue({ page: 9, total: 30 })
    open('/products/low-stock?page=9')
    expect(await screen.findByText(t('LowStock.empty'))).toBeDefined()
    expect(screen.queryByText(t('LowStock.none'))).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
  })

  test('leads from page to page, and says what is wrong with a page in the address', async () => {
    answers.mockImplementation((page) => ({ page: Number(page), total: 60, variants: [variant(`P${page}`, 1, 2)] }))
    open()
    await screen.findByText('KFT-P1')
    fireEvent.click(screen.getByRole('link', { name: t('List.next') }))
    await screen.findByText('KFT-P2')
    expect(status()).toBe(t('List.page', { page: 2, pages: 3 }))
    expect(screen.getByRole('link', { name: t('List.previous') }).getAttribute('href')).toBe(
      '/ziwi/products/low-stock?page=1',
    )

    cleanup()
    const fields = [{ field: 'page', code: 'too-small' as const }]
    answers.mockReturnValue({ type: '/problems/wrong-value', title: '', status: 400, detail: '', fields })
    open('/products/low-stock?page=0')
    expect(await screen.findByText(t('List.failed'))).toBeDefined()
    expect(status()).toBe(`${t('List.failed')}page – ${t('FieldCode.too-small')}`)
  })
})
