import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type {
  AdminProduct,
  AdminStockSetLowLevelsData,
  CategoryList,
  CollectionList,
  LowStockList,
  ProblemDetails,
  SizeList,
  StockLine,
  StockLines,
  WrongField,
} from '@ziwishop/api-client'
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

// The low levels on the page of a product. That the form asks before typed work is lost stands in Form.test.tsx.

const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
const sizes: SizeList = { sizes: ['S', 'M'].map((name) => ({ id: `id-${name}`, version: 1, name, texts: [] })) }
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
        forSale: size === 'S',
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
const save = vi.fn<(sent: AdminStockSetLowLevelsData['body']) => Response>()
const lowStock = vi.fn<() => LowStockList>()

const refuse = (status: 400 | 409, ...fields: WrongField[]) =>
  Response.json({ type: '/problems/refused', title: '', status, detail: '', fields } satisfies ProblemDetails, {
    status,
  })
const keep = ({ lines }: AdminStockSetLowLevelsData['body']) => {
  stock = stock.map((line) => ({ ...line, ...lines.find(({ variantId }) => variantId === line.variantId) }))
  stock = stock.map(({ variantId, pieces, promised, lowLevel }) => ({ variantId, pieces, promised, lowLevel }))
  const kept = lines.map(({ variantId }) => stock.find((line) => line.variantId === variantId)!)
  return Response.json({ lines: kept } satisfies StockLines)
}

const scrollIntoView = vi.fn()
beforeEach(() => {
  stock = [
    { variantId: 'Navy-S', pieces: 5, promised: 0, lowLevel: 2 },
    { variantId: 'Navy-M', pieces: 1, promised: 0, lowLevel: 1500 },
  ]
  save.mockImplementation(keep)
  lowStock.mockReturnValue({ page: 1, size: 24, total: 0, variants: [], mainLanguage: 'en' })
  Element.prototype.scrollIntoView = scrollIntoView
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return Response.json(sizes)
    if (pathname === '/api/admin/ziwi/categories')
      return Response.json({ categories: [], mainLanguage: 'en' } satisfies CategoryList)
    if (pathname === '/api/admin/ziwi/collections')
      return Response.json({ collections: [], mainLanguage: 'en' } satisfies CollectionList)
    if (pathname === '/api/admin/ziwi/facts') return Response.json({ fibres: [], countries: [] })
    if (pathname === '/api/admin/ziwi/size-guides') return Response.json({ sizeGuides: [], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/low-stock') return Response.json(lowStock())
    if (request.method === 'GET') return Response.json({ ...kaftan, stock })
    return save((await request.json()) as AdminStockSetLowLevelsData['body'])
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  save.mockReset()
  lowStock.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the low levels of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })

  async function open(address = '/products/id-kaftan') {
    rememberLanguage(reader)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))} />)
    return within(await screen.findByRole('region', { name: t('LowStock.lowLevel') }))
  }
  type Part = Awaited<ReturnType<typeof open>>
  const field = (part: Part, variant: string) =>
    part.getByRole<HTMLInputElement>('textbox', { name: `${t('LowStock.lowLevel')} ${variant}` })
  const type = (part: Part, variant: string, value: string) =>
    fireEvent.change(field(part, variant), { target: { value } })
  /** What is written under a field. */
  const about = (part: Part, variant: string) =>
    document.getElementById(field(part, variant).getAttribute('aria-describedby') ?? '')?.textContent
  const press = (part: Part, name: string) => fireEvent.click(part.getByRole('button', { name }))
  const levels = (part: Part) => part.getAllByRole<HTMLInputElement>('textbox').map(({ value }) => value)

  test('stand there for each size, and one save sends those that were typed with the ones that were seen', async () => {
    const part = await open()
    expect(levels(part)).toEqual(['2', '1500'])
    // One that is no longer sold says so. The name of its field does not.
    expect(part.getAllByText(t('Variants.noLongerSold'))).toHaveLength(1)
    expect(part.queryByRole('button')).toBeNull()

    type(part, 'Navy M', '7')
    type(part, 'Navy S', '٠')
    press(part, t('Form.save'))
    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect(save.mock.calls).toEqual([
      [
        {
          lines: [
            { variantId: 'Navy-M', lowLevel: 7, seen: 1500 },
            { variantId: 'Navy-S', lowLevel: 0, seen: 2 },
          ],
        },
      ],
    ])
    expect(levels(part)).toEqual(['0', '7'])
  })

  test('leave alone what is typed for the product and for its stock', async () => {
    const part = await open()
    const name = () => screen.getAllByRole<HTMLInputElement>('textbox').find(({ lang }) => lang === 'en')!
    fireEvent.change(name(), { target: { value: 'Long kaftan' } })
    const pieces = within(screen.getByRole('region', { name: t('Stock.title') }))
    fireEvent.click(pieces.getByRole('radio', { name: t('Stock.received') }))
    const came = pieces.getByRole<HTMLInputElement>('textbox', { name: `${t('Stock.received')} Navy S` })
    fireEvent.change(came, { target: { value: '12' } })
    type(part, 'Navy S', '3')
    press(part, t('Form.save'))

    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect([name().value, came.value]).toEqual(['Long kaftan', '12'])
  })

  test('say so when somebody else set one meanwhile, keep what was typed, and open the new one', async () => {
    const part = await open()
    type(part, 'Navy S', '3')
    stock = stock.map((line) => ({ ...line, lowLevel: 9 }))
    save.mockReturnValue(refuse(409, { field: '/lines/0/lowLevel', code: 'changed' }))
    press(part, t('Form.save'))

    expect(await part.findByText(t('Form.changed'))).toBeDefined()
    expect(about(part, 'Navy S')).toBe(t('FieldCode.changed'))
    expect(field(part, 'Navy S')).toBe(document.activeElement)
    expect(field(part, 'Navy S').value).toBe('3')
    press(part, t('Form.openNew'))
    await vi.waitFor(() => expect(levels(part)).toEqual(['9', '9']))
    expect(part.getByRole('heading', { name: t('LowStock.lowLevel') })).toBe(document.activeElement)
  })

  test('name a text that is no number at its field, until it is changed', async () => {
    const part = await open()
    type(part, 'Navy M', '')
    save.mockReturnValue(refuse(400, { field: '/lines/0/lowLevel', code: 'not-a-whole-number' }))
    press(part, t('Form.save'))

    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(save.mock.calls[0]![0]).toEqual({ lines: [{ variantId: 'Navy-M', lowLevel: null, seen: 1500 }] })
    expect(about(part, 'Navy M')).toBe(t('FieldCode.not-a-whole-number'))
    expect(about(part, 'Navy S')).toBeUndefined()
    type(part, 'Navy M', '4')
    expect(about(part, 'Navy M')).toBeUndefined()
  })

  test('say at the first field that none was changed', async () => {
    const part = await open()
    type(part, 'Navy M', '4')
    type(part, 'Navy M', '1500')
    save.mockReturnValue(refuse(400, { field: '/lines', code: 'missing' }))
    press(part, t('Form.save'))

    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(about(part, 'Navy S')).toBe(t('LowStock.noLevel'))
  })

  test('are asked for again on the list of low stock once one has changed', async () => {
    lowStock.mockReturnValue({
      page: 1,
      size: 24,
      total: 1,
      variants: [
        {
          ...stock[1]!,
          productId: 'id-kaftan',
          productTexts: names('Kaftan'),
          colourTexts: names('Navy'),
          size: 'M',
          code: 'KFT-M',
        },
      ],
      mainLanguage: 'en',
    })
    rememberLanguage(reader)
    const history = createMemoryHistory({ initialEntries: ['/ziwi/products/low-stock'] })
    render(<RouterProvider router={createAppRouter(history)} />)
    fireEvent.click(await screen.findByRole('link', { name: 'Kaftan' }))
    const part = within(await screen.findByRole('region', { name: t('LowStock.lowLevel') }))
    // Whoever comes from there is where the pieces are typed, also with the keyboard.
    const stockTitle = screen.getByRole('heading', { name: t('Stock.title') })
    expect(stockTitle).toBe(document.activeElement)
    expect(scrollIntoView.mock.contexts).toContain(stockTitle)

    type(part, 'Navy M', '0')
    press(part, t('Form.save'))
    await part.findByText(t('Form.saved'))
    lowStock.mockImplementation(() => {
      throw new TypeError('Failed to fetch')
    })
    history.back()
    // What it said before is not there any more, also when no answer comes now.
    expect(await screen.findByText(t('List.failed'))).toBeDefined()
    expect(screen.queryByText('KFT-M')).toBeNull()
  })
})
