import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProduct, LowStockList, ProblemDetails, StockLine } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './LowStockPage'
import './ProductPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

// How many pieces are promised, wherever staff see how many there are.

const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
const sizes = ['S', 'M'].map((name) => ({ id: `id-${name}`, version: 1, name, texts: [] }))
const kaftan: Omit<AdminProduct, 'stock'> = {
  id: 'id-kaftan',
  version: 4,
  state: 'in-shop',
  texts: names('Kaftan').map((text) => ({ ...text, description: null })),
  colours: [
    {
      id: 'id-Navy',
      missing: [],
      texts: names('Navy'),
      variants: ['S', 'M'].map((size) => ({
        id: `Navy-${size}`,
        sizeId: `id-${size}`,
        code: `KFT-${size}`,
        prices: [],
        forSale: true,
      })),
      pictures: [],
      model: null,
    },
  ],
  categories: [],
  collections: [],
  facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
  sizeGuideId: null,
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}

/** What the API holds now. */
let stock: StockLine[]
const sendChange = vi.fn<(sent: unknown) => Response>()

beforeEach(() => {
  stock = [
    { variantId: 'Navy-S', pieces: 1500, promised: 1200, lowLevel: 2 },
    { variantId: 'Navy-M', pieces: 3, promised: 0, lowLevel: 2 },
  ]
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    const answers: Record<string, object> = {
      '/api/admin/ziwi/sizes': { sizes },
      '/api/admin/ziwi/facts': { fibres: [], countries: [] },
      '/api/admin/ziwi/size-guides': { sizeGuides: [], mainLanguage: 'en' },
      '/api/admin/ziwi/categories': { categories: [], mainLanguage: 'en' },
      '/api/admin/ziwi/collections': { collections: [], mainLanguage: 'en' },
      '/api/admin/ziwi/products/id-kaftan': { ...kaftan, stock },
      '/api/admin/ziwi/low-stock': {
        page: 1,
        size: 24,
        total: 2,
        variants: stock.map((line) => ({
          ...line,
          productId: 'id-kaftan',
          productTexts: names('Kaftan'),
          colourTexts: names('Navy'),
          size: line.variantId.at(-1)!,
          code: line.variantId,
        })),
        mainLanguage: 'en',
      } satisfies LowStockList,
    }
    return pathname === '/api/admin/ziwi/stock/changes'
      ? sendChange(await request.json())
      : Response.json(answers[pathname])
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  sendChange.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('promised pieces in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const written = (number: number) => new Intl.NumberFormat(language, { numberingSystem: 'latn' }).format(number)
  const promised = t('Stock.promised', { pieces: written(1200) })

  function open(address: string) {
    rememberLanguage(language)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))} />)
  }
  const openStock = async () => {
    open('/products/id-kaftan')
    return within(await screen.findByRole('region', { name: t('Stock.title') }))
  }

  test('stand under the pieces of a size on the page of its product, and only when there are some', async () => {
    const part = await openStock()
    const cells = part.getAllByRole('cell').map(({ textContent }) => textContent)

    expect(cells).toContain(`${written(1500)}${promised}`)
    expect(cells).toContain('3')
  })

  test('stand on the list of low stock in the same way', async () => {
    open('/products/low-stock')
    const table = within(await screen.findByRole('table', { name: t('LowStock.title') }))
    const cells = table.getAllByRole('cell').map(({ textContent }) => textContent)

    expect(cells).toContain(`${written(1500)}${promised}`)
    expect(cells).toContain('3')
  })

  test('are why a lower count is refused, and its field says so', async () => {
    const part = await openStock()
    fireEvent.click(part.getByRole('radio', { name: t('Stock.counted') }))
    const field = part.getByRole('textbox', { name: `${t('Stock.counted')} Navy S` })
    fireEvent.change(field, { target: { value: '1100' } })
    const fields = [{ field: '/lines/0/pieces', code: 'promised' as const }]
    const refused = { type: '/problems/refused', title: '', status: 409, detail: '', fields } satisfies ProblemDetails
    sendChange.mockReturnValue(Response.json(refused, { status: 409 }))
    fireEvent.click(part.getByRole('button', { name: t('Form.save') }))

    expect(await part.findByText(t('FieldCode.promised'))).toBeDefined()
    expect(field.getAttribute('aria-invalid')).toBe('true')
  })

  test('are not free: when every piece is promised, the page says that all is sold out', async () => {
    stock = stock.map((line) => ({ ...line, promised: line.pieces }))
    await openStock()

    expect(screen.getByText(t('InShop.noPieces'))).toBeDefined()
  })
})
