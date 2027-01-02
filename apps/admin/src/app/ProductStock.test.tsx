import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type {
  AdminProduct,
  CategoryList,
  CollectionList,
  ProblemDetails,
  SizeList,
  StockHistory,
  StockHistoryLine,
  StockLine,
  WrongField,
} from '@ziwishop/api-client'
import { createFormatter, createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

// The stock on the page of a product. What the rest of that page does stands in ProductPage.test.tsx.

const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
const sizes: SizeList = {
  sizes: ['S', 'M', 'L'].map((name) => ({ id: `id-${name}`, version: 1, name, texts: [] })),
}
/** Sand is no longer sold. Its pieces are still there. */
const colour = (name: string, ...sizes: string[]): AdminProduct['colours'][number] => ({
  id: `id-${name}`,
  missing: [],
  texts: names(name),
  variants: sizes.map((size) => ({
    id: `${name}-${size}`,
    sizeId: `id-${size}`,
    code: `${name}-${size}`,
    prices: [],
    forSale: name !== 'Sand',
  })),
  pictures: [],
  model: null,
})
const kaftan: Omit<AdminProduct, 'stock'> = {
  id: 'id-kaftan',
  version: 4,
  state: 'in-shop',
  texts: names('Kaftan').map((text) => ({ ...text, description: null })),
  colours: [colour('Navy', 'S', 'M'), colour('Sand', 'M'), colour('White')],
  categories: [],
  collections: [],
  facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
  sizeGuideId: null,
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}

/** How many pieces the API holds now, in the order of its answer. */
let stock: StockLine[]
const readProduct = vi.fn<() => Promise<Response>>()
const saveProduct = vi.fn<(sent: unknown) => Promise<Response>>()
const sendChange = vi.fn<(sent: unknown) => Promise<Response>>()
const readHistory = vi.fn<(variantId: string, query: string) => Promise<Response>>()

const answer = (body: object) => Promise.resolve(Response.json(body))
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
const refuse = (status: 400 | 409, ...fields: WrongField[]) =>
  Promise.resolve(
    Response.json({ type: '/problems/refused', title: '', status, detail: '', fields } satisfies ProblemDetails, {
      status,
    }),
  )
/** The API holds these pieces from now on. What it does not name stays as it is. */
const hold = (pieces: Record<string, number>) => {
  stock = stock.map((line) => ({ ...line, pieces: pieces[line.variantId] ?? line.pieces }))
}
/** The API writes what was sent, and says how many there are now. */
const keep = (pieces: Record<string, number>) => () => {
  hold(pieces)
  return answer({ lines: stock.filter(({ variantId }) => variantId in pieces) })
}

beforeEach(() => {
  stock = [
    { variantId: 'Navy-S', pieces: 5, promised: 0, lowLevel: 2 },
    { variantId: 'Navy-M', pieces: 0, promised: 0, lowLevel: 2 },
    { variantId: 'Sand-M', pieces: 1200, promised: 0, lowLevel: 2 },
  ]
  readProduct.mockImplementation(() => answer({ ...kaftan, stock }))
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname, search } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return answer(sizes)
    if (pathname === '/api/admin/ziwi/facts') return answer({ fibres: [], countries: [] })
    if (pathname === '/api/admin/ziwi/size-guides') return answer({ sizeGuides: [], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/categories')
      return answer({ categories: [], mainLanguage: 'en' } satisfies CategoryList)
    if (pathname === '/api/admin/ziwi/collections')
      return answer({ collections: [], mainLanguage: 'en' } satisfies CollectionList)
    if (pathname === '/api/admin/ziwi/stock/changes') return sendChange(await request.json())
    if (pathname.endsWith('/history')) return readHistory(pathname.split('/').at(-2)!, search)
    return request.method === 'GET' ? readProduct() : saveProduct(await request.json())
  })
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom knows the element and neither of its functions.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement) {
      this.open = false
      this.dispatchEvent(new Event('close'))
    },
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  for (const mock of [readProduct, saveProduct, sendChange, readHistory]) mock.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the stock of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const written = (number: number) => createFormatter({ locale: reader }).number(number, { numberingSystem: 'latn' })

  function openPage() {
    rememberLanguage(reader)
    render(
      <RouterProvider
        router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/id-kaftan'] }))}
      />,
    )
  }
  const findStock = () => screen.findByRole('region', { name: t('Stock.title') })
  async function openStock() {
    openPage()
    return within(await findStock())
  }
  type Part = Awaited<ReturnType<typeof openStock>>

  // It would stand there first, and the form would then push it away from whoever came for it.
  test.each(['sizes', 'categories', 'collections', 'facts', 'size-guides'])(
    'comes with the form above it: both wait for the %s',
    async (last) => {
      const answerAtOnce = fetch
      let arrive = () => {}
      const waiting = new Promise<void>((done) => (arrive = done))
      vi.stubGlobal('fetch', async (request: Request) => {
        if (request.url.endsWith(`/api/admin/ziwi/${last}`)) await waiting
        return answerAtOnce(request)
      })
      openPage()
      await screen.findByRole('heading', { level: 1, name: 'Kaftan' })
      await expect(screen.findByRole('region', { name: t('Stock.title') }, { timeout: 200 })).rejects.toThrow()

      arrive()
      // Only from here on can it come, so only now somebody begins to wait for it.
      await findStock()
      expect(document.querySelectorAll('form')).toHaveLength(3)
    },
  )

  /** The first two cells of each row, and the name of a colour alone. */
  const rows = (part: Part) =>
    part
      .getAllByRole('row')
      .slice(1)
      .map((row) => [...row.children].slice(0, 2).map(({ textContent }) => textContent))
  /** A size that is no longer sold says so. The name of its field does not. */
  const gone = (size: string) => `${size}${t('Variants.noLongerSold')}`
  const choose = (part: Part, reason: 'received' | 'damaged' | 'counted') =>
    fireEvent.click(part.getByRole('radio', { name: t(`Stock.${reason}`) }))
  const chosen = (part: Part) => part.getAllByRole<HTMLInputElement>('radio').filter(({ checked }) => checked).length
  const fields = (part: Part) => part.queryAllByRole<HTMLInputElement>('textbox')
  /** The field of a variant, such as "Navy S". Its name says too what is typed there. */
  const field = (part: Part, variant: string) =>
    fields(part).find((one) => one.getAttribute('aria-labelledby')?.endsWith(variant.replace(' ', '-')))!
  const type = (part: Part, variant: string, value: string) =>
    fireEvent.change(field(part, variant), { target: { value } })
  /** What is written under a field. */
  const about = (part: Part, variant: string) => {
    const [id] = field(part, variant).getAttribute('aria-describedby')?.split(' ') ?? []
    return id && document.getElementById(id)!.textContent
  }
  const press = (part: Part, name: string) => fireEvent.click(part.getByRole('button', { name }))
  const save = (part: Part) => press(part, t('Form.save'))
  const sent = () => sendChange.mock.calls.map(([body]) => body)
  /** Whoever comes back to the page makes it ask again. */
  const comeBack = () =>
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
  const productName = () => screen.getAllByRole<HTMLInputElement>('textbox').find(({ lang }) => lang === 'en')!
  const typeName = (value: string) => fireEvent.change(productName(), { target: { value } })

  test('says how many pieces there are of each size of each colour, and asks for numbers once it is clear why', async () => {
    const part = await openStock()
    expect(rows(part)).toEqual([['Navy'], ['S', '5'], ['M', '0'], ['Sand'], [gone('M'), written(1200)]])
    expect(chosen(part)).toBe(0)
    expect(fields(part)).toHaveLength(0)
    expect(part.queryByRole('button', { name: t('Form.save') })).toBeNull()

    choose(part, 'damaged')
    const column = t('Stock.damaged')
    for (const name of [`${column} Navy S`, `${column} Navy M`, `${column} Sand M`]) {
      expect(part.getByRole<HTMLInputElement>('textbox', { name }).value).toBe('')
    }
  })

  test('takes a delivery in several sizes as one action, and leaves alone what is typed for the product', async () => {
    sendChange.mockImplementation(keep({ 'Navy-S': 17, 'Sand-M': 1203 }))
    const part = await openStock()
    typeName('Long kaftan')
    choose(part, 'received')
    type(part, 'Navy S', '12')
    type(part, 'Navy M', '4')
    type(part, 'Sand M', '3')
    // Nothing came of this size after all.
    type(part, 'Navy M', '')
    save(part)

    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect(sent()).toEqual([
      {
        reason: 'received',
        lines: [
          { variantId: 'Navy-S', pieces: 12, seen: 5 },
          { variantId: 'Sand-M', pieces: 3, seen: 1200 },
        ],
      },
    ])
    expect(rows(part)).toEqual([['Navy'], ['S', '17'], ['M', '0'], ['Sand'], [gone('M'), written(1203)]])
    // The next action begins with the question what happened.
    await vi.waitFor(() => expect(chosen(part)).toBe(0))
    expect(fields(part)).toHaveLength(0)

    expect(saveProduct).not.toHaveBeenCalled()
    expect(productName().value).toBe('Long kaftan')
    saveProduct.mockImplementation(() => answer({ ...kaftan, version: 5, stock }))
    fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))
    await vi.waitFor(() => expect(saveProduct).toHaveBeenCalled())
    expect(saveProduct.mock.calls[0]![0]).toMatchObject({ version: 4 })
  })

  test('shows the numbers of the answer also when the product cannot be asked again', async () => {
    sendChange.mockImplementation(keep({ 'Navy-S': 6 }))
    const part = await openStock()
    choose(part, 'received')
    type(part, 'Navy S', '1')
    readProduct.mockImplementation(noAnswer)
    save(part)
    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect(rows(part)[1]).toEqual(['S', '6'])
  })

  test('refuses more damaged pieces than there are, at their field, and shows how many there are now', async () => {
    const part = await openStock()
    choose(part, 'damaged')
    type(part, 'Navy M', '1')
    type(part, 'Navy S', '4')
    // Somebody else took some meanwhile.
    hold({ 'Navy-S': 3 })
    sendChange.mockImplementation(() => refuse(409, { field: '/lines/1/pieces', code: 'not-enough' }))
    save(part)

    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(rows(part)[1]).toEqual(['S', '3'])
    expect(about(part, 'Navy S')).toBe(t('FieldCode.not-enough'))
    expect(field(part, 'Navy S')).toBe(document.activeElement)
    expect(fields(part).map(({ value, ariaInvalid }) => [value, ariaInvalid])).toEqual([
      ['4', 'true'],
      ['1', 'false'],
      ['', 'false'],
    ])

    // The reason belongs to this number of damaged pieces.
    choose(part, 'received')
    expect(about(part, 'Navy S')).toBeUndefined()
    choose(part, 'damaged')
    type(part, 'Navy S', '3')
    expect(about(part, 'Navy S')).toBeUndefined()
  })

  test('counts against the number that was seen. When it is another one by now, it shows that one and goes on', async () => {
    const part = await openStock()
    choose(part, 'counted')
    type(part, 'Navy S', '4')
    type(part, 'Sand M', '1198')
    // The page asks again by itself while somebody counts. That makes the count no newer.
    hold({ 'Navy-S': 7 })
    comeBack()
    await vi.waitFor(() => expect(rows(part)[1]).toEqual(['S', '7']))
    sendChange.mockImplementation(() => refuse(409, { field: '/lines/0/pieces', code: 'changed' }))
    save(part)

    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(about(part, 'Navy S')).toBe(t('Stock.changed', { pieces: '7' }))
    expect(part.queryByRole('button', { name: t('Form.openNew') })).toBeNull()

    sendChange.mockImplementation(keep({ 'Navy-S': 4, 'Sand-M': 1198 }))
    save(part)
    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    const lines = (seen: number) => [
      { variantId: 'Navy-S', pieces: 4, seen },
      { variantId: 'Sand-M', pieces: 1198, seen: 1200 },
    ]
    expect(sent()).toEqual([
      { reason: 'counted', lines: lines(5) },
      { reason: 'counted', lines: lines(7) },
    ])
    expect(rows(part)).toEqual([['Navy'], ['S', '4'], ['M', '0'], ['Sand'], [gone('M'), written(1198)]])
  })

  test('reads the digits of an Arabic keyboard, and sends any other text on as no number', async () => {
    const part = await openStock()
    choose(part, 'received')
    type(part, 'Navy S', '١٢')
    type(part, 'Navy M', '1.000')
    sendChange.mockImplementation(() => refuse(400, { field: '/lines/1/pieces', code: 'not-a-whole-number' }))
    save(part)

    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(sent()).toMatchObject([{ lines: [{ pieces: 12 }, { pieces: null }] }])
    expect(about(part, 'Navy M')).toBe(t('FieldCode.not-a-whole-number'))
    expect(field(part, 'Navy M').value).toBe('1.000')
  })

  test('says at the first field that no number was typed', async () => {
    const part = await openStock()
    choose(part, 'counted')
    sendChange.mockImplementation(() => refuse(400, { field: '/lines', code: 'missing' }))
    save(part)

    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(about(part, 'Navy S')).toBe(t('Stock.noNumber'))
    expect(fields(part).filter(({ ariaInvalid }) => ariaInvalid === 'true')).toHaveLength(1)
    type(part, 'Sand M', '3')
    expect(about(part, 'Navy S')).toBeUndefined()
  })

  test.each(['received', 'damaged'] as const)(
    'takes 0 pieces %s as nothing that happened, and a reason still stands at its own field',
    async (reason) => {
      const part = await openStock()
      choose(part, reason)
      type(part, 'Navy S', '0')
      type(part, 'Sand M', '9999')
      sendChange.mockImplementation(() => refuse(409, { field: '/lines/0/pieces', code: 'not-enough' }))
      save(part)

      expect(await part.findByText(t('Form.refused'))).toBeDefined()
      expect(sent()).toEqual([{ reason, lines: [{ variantId: 'Sand-M', pieces: 9999, seen: 1200 }] }])
      expect(about(part, 'Navy S')).toBeUndefined()
      expect(about(part, 'Sand M')).toBe(t('FieldCode.not-enough'))
      expect(field(part, 'Navy S').value).toBe('0')
    },
  )

  test('says at its own field that 0 pieces received change nothing, and sends a count of 0', async () => {
    const part = await openStock()
    choose(part, 'received')
    type(part, 'Navy M', '0')
    sendChange.mockImplementation(() => refuse(400, { field: '/lines', code: 'missing' }))
    save(part)
    expect(await part.findByText(t('Form.refused'))).toBeDefined()
    expect(about(part, 'Navy M')).toBe(t('Stock.onlyZero'))
    expect(about(part, 'Navy S')).toBeUndefined()

    choose(part, 'counted')
    expect(about(part, 'Navy M')).toBeUndefined()
    sendChange.mockImplementation(keep({ 'Navy-M': 0 }))
    save(part)
    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect(sent()).toEqual([
      { reason: 'received', lines: [] },
      { reason: 'counted', lines: [{ variantId: 'Navy-M', pieces: 0, seen: 0 }] },
    ])
  })

  test('says beside "Show in the shop" that all is sold out, and leads here, until there is a piece', async () => {
    // There are pieces of the one that is no longer sold. They help no buyer.
    hold({ 'Navy-S': 0 })
    const part = await openStock()
    const inShop = within(screen.getByRole('region', { name: t('InShop.title') }))
    expect(inShop.getByText(t('InShop.noPieces'))).toBeDefined()
    expect(inShop.getByRole<HTMLAnchorElement>('link', { name: t('InShop.typePieces') }).hash).toBe('#stock')

    choose(part, 'received')
    type(part, 'Navy M', '2')
    sendChange.mockImplementation(keep({ 'Navy-M': 2 }))
    save(part)
    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect(inShop.queryByText(t('InShop.noPieces'))).toBeNull()
    expect(inShop.queryByRole('link')).toBeNull()
  })

  test('without an answer it says where to look before the same pieces come in twice', async () => {
    sendChange.mockImplementation(noAnswer)
    const part = await openStock()
    choose(part, 'received')
    type(part, 'Navy S', '12')
    // They did arrive.
    hold({ 'Navy-S': 17 })
    save(part)

    expect(await part.findByText(t('Form.notConfirmedAction'))).toBeDefined()
    expect(rows(part)[1]).toEqual(['S', '17'])
    expect(field(part, 'Navy S').value).toBe('12')
  })

  test('says that nothing was saved when somebody else is saving, so the same pieces can be sent again', async () => {
    sendChange.mockResolvedValue(Response.json({ type: '/problems/being-saved', status: 503 }, { status: 503 }))
    const part = await openStock()
    choose(part, 'received')
    type(part, 'Navy S', '12')
    save(part)

    expect(await part.findByText(t('Form.beingSaved'))).toBeDefined()
    expect(field(part, 'Navy S').value).toBe('12')
  })

  test('waits for the save of the product, whose answer could bring back an old number', async () => {
    let arrive = () => {}
    const old = { ...kaftan, version: 5, stock }
    saveProduct.mockImplementation(() => new Promise((done) => (arrive = () => done(Response.json(old)))))
    sendChange.mockImplementation(keep({ 'Navy-S': 6 }))
    const part = await openStock()
    typeName('Long kaftan')
    fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))
    await vi.waitFor(() => expect(saveProduct).toHaveBeenCalled())
    choose(part, 'received')
    type(part, 'Navy S', '1')
    save(part)
    expect(await part.findByText(t('Form.saving'))).toBeDefined()
    expect(sendChange).not.toHaveBeenCalled()

    act(arrive)
    expect(await part.findByText(t('Form.saved'))).toBeDefined()
    expect(rows(part)[1]).toEqual(['S', '6'])
  })

  test('discards what was typed for the stock or for the product, and never both', async () => {
    const part = await openStock()
    typeName('Long kaftan')
    choose(part, 'received')
    type(part, 'Navy S', '12')
    // Somebody else changed both meanwhile.
    hold({ 'Navy-S': 8 })
    readProduct.mockImplementation(() => answer({ ...kaftan, version: 5, texts: [], stock }))

    const [ofProduct] = screen.getAllByRole('button', { name: t('Form.discard') })
    fireEvent.click(ofProduct!)
    await vi.waitFor(() => expect(rows(part)[1]).toEqual(['S', '8']))
    expect(field(part, 'Navy S').value).toBe('12')
    expect(screen.getAllByRole('button', { name: t('Form.discard') })).toHaveLength(1)

    readProduct.mockImplementation(() => answer({ ...kaftan, stock }))
    comeBack()
    await vi.waitFor(() => expect(productName()?.value).toBe('Kaftan'))
    typeName('Short kaftan')
    hold({ 'Navy-S': 9 })
    press(part, t('Form.discard'))
    await vi.waitFor(() => expect(rows(part)[1]).toEqual(['S', '9']))
    expect(fields(part)).toHaveLength(0)
    expect(part.getByRole('heading', { name: t('Stock.title') })).toBe(document.activeElement)
    expect(productName().value).toBe('Short kaftan')
  })

  test('has no stock part while no size is saved', async () => {
    readProduct.mockImplementation(() => answer({ ...kaftan, colours: [colour('White')], stock: [] }))
    rememberLanguage(reader)
    render(
      <RouterProvider
        router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/id-kaftan'] }))}
      />,
    )
    await screen.findByRole('group', { name: t('Colours.title') })
    expect(screen.queryByRole('region', { name: t('Stock.title') })).toBeNull()
    expect(screen.queryByRole('link', { name: t('Stock.title') })).toBeNull()
  })

  describe('and the history of one size', () => {
    const moments = ['2026-12-27T14:05:00.000Z', '2026-12-26T09:30:00.000Z']
    const format = createFormatter({
      locale: reader,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
    /** The day and the time, as the reader writes them. */
    const written = (moment: string) =>
      ([{ dateStyle: 'medium' }, { timeStyle: 'short' }] as const)
        .map((style) => format.dateTime(new Date(moment), { ...style, numberingSystem: 'latn' }))
        .join(' ')
    const lines: StockHistoryLine[] = [
      { moment: moments[0]!, reason: 'counted', change: -2, piecesAfter: 5 },
      { moment: moments[1]!, reason: 'received', change: 7, piecesAfter: 7 },
    ]
    const answerHistory = (given: Partial<StockHistory>) =>
      answer({ page: 1, size: 10, total: given.lines?.length ?? 0, lines: [], ...given } satisfies StockHistory)
    const openHistory = async () => {
      const part = await openStock()
      press(part, `${t('Stock.history')} Navy S`)
      return within(await screen.findByRole('dialog', { name: `${t('Stock.history')}Navy S` }))
    }
    const cells = (part: Part) =>
      part.getAllByRole('row').map((row) => [...row.children].map(({ textContent }) => textContent))
    /** Without the sign for the direction that Arabic puts in front. */
    const plain = (text: string | null) => text?.replaceAll(/[\u200e\u200f]/g, '')

    test('says day, what happened, change and pieces after, the newest first, and closes again', async () => {
      readHistory.mockImplementation(() => answerHistory({ lines }))
      const history = await openHistory()
      await history.findByText(t('List.page', { page: 1, pages: 1 }))
      expect(readHistory.mock.calls).toEqual([['Navy-S', '?page=1&size=10']])
      const table = cells(history)
      expect(table[0]).toEqual([t('Stock.day'), t('Stock.event'), t('Stock.change'), t('Stock.piecesAfter')])
      expect(table.slice(1).map(([moment, reason, change, after]) => [moment, reason, plain(change!), after])).toEqual([
        [written(moments[0]!), t('Stock.counted'), '-2', '5'],
        [written(moments[1]!), t('Stock.received'), '+7', '7'],
      ])

      press(history, t('Stock.close'))
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    test('comes in pages. The buttons stay on the first and on the last one', async () => {
      readHistory.mockImplementation((_, query) => {
        const page = Number(new URLSearchParams(query).get('page'))
        return answerHistory({ page, total: 11, lines: [lines[page - 1]!] })
      })
      const history = await openHistory()
      await history.findByText(t('List.page', { page: 1, pages: 2 }))
      const turns = () =>
        [t('List.previous'), t('List.next')].map((name) => history.getByRole('button', { name }).ariaDisabled)
      expect(turns()).toEqual(['true', 'false'])

      press(history, t('List.next'))
      await history.findByText(t('List.page', { page: 2, pages: 2 }))
      expect(cells(history)[1]![1]).toBe(t('Stock.received'))
      expect(turns()).toEqual(['false', 'true'])

      press(history, t('List.next'))
      press(history, t('List.previous'))
      await history.findByText(t('List.page', { page: 1, pages: 2 }))
      expect(readHistory.mock.calls.map(([, query]) => query)).not.toContain('?page=3&size=10')
    })

    test('keeps "Try again" while a page that failed is asked again, with the page before it still there', async () => {
      readHistory.mockImplementation(() => answerHistory({ total: 11, lines: [lines[0]!] }))
      const history = await openHistory()
      await history.findByText(t('List.page', { page: 1, pages: 2 }))
      readHistory.mockImplementation(noAnswer)
      press(history, t('List.next'))
      await history.findByText(t('List.failed'))

      let arrive = () => {}
      readHistory.mockImplementation(
        () =>
          new Promise((done) => {
            arrive = () => void answerHistory({ page: 2, total: 11, lines: [lines[1]!] }).then(done)
          }),
      )
      const again = history.getByRole('button', { name: t('List.tryAgain') })
      again.focus()
      fireEvent.click(again)
      await history.findByText(t('List.loading'))
      expect(again).toBe(document.activeElement)

      act(arrive)
      await history.findByText(t('List.page', { page: 2, pages: 2 }))
      expect(history.queryByRole('button', { name: t('List.tryAgain') })).toBeNull()
    })

    test('says that nothing has happened yet, or that it could not be loaded, and is asked again after a change', async () => {
      readHistory.mockImplementation(noAnswer)
      const history = await openHistory()
      await history.findByText(t('List.failed'))
      readHistory.mockImplementation(() => answerHistory({}))
      press(history, t('List.tryAgain'))
      await history.findByText(t('Stock.empty'))
      expect(history.queryByRole('table')).toBeNull()
      press(history, t('Stock.close'))

      const part = within(screen.getByRole('region', { name: t('Stock.title') }))
      choose(part, 'received')
      type(part, 'Navy S', '1')
      sendChange.mockImplementation(noAnswer)
      save(part)
      await part.findByText(t('Form.notConfirmedAction'))
      // What it said before must not stand there now: somebody looks whether the pieces have arrived.
      readHistory.mockImplementation(noAnswer)
      press(part, `${t('Stock.history')} Navy S`)
      const again = within(await screen.findByRole('dialog'))
      await again.findByText(t('List.failed'))
      expect(again.queryByText(t('Stock.empty'))).toBeNull()
    })
  })
})
