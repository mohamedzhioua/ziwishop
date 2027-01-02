import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import type { ProductsImport, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { chosenFile } from '../../../api/test/support/chosen-file.mjs'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductsImportPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const seen = 'a'.repeat(64)
const found: ProductsImport = {
  newProducts: 1,
  newVariants: 3,
  changedProducts: 1200,
  changedPrices: 2500,
  wrong: [],
  seen,
}
const nothing: ProductsImport = { ...found, newProducts: 0, newVariants: 0, changedProducts: 0, changedPrices: 0 }
const refused = (fields: WrongField[], status = 409) =>
  Response.json({ type: '/problems/refused', title: 'Refused', status, fields }, { status })
const name = 'products.csv'
/** The name as the page shows it: kept apart from the direction of the sentence. */
const shown = `\u2068${name}\u2069`
/** The search below reads every kind of space as a plain one. French has another one before ":". */
const plain = (text: string) => text.replaceAll('\u00a0', ' ')

/** Every question of this page: which one, what it says and what was sent with it. */
let sent: { path: string; type: string | null; body: string }[]
const answer = vi.fn<() => Promise<Response>>()

beforeEach(() => {
  sent = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname, search } = new URL(request.url)
    sent.push({ path: pathname + search, type: request.headers.get('Content-Type'), body: await request.text() })
    return await answer()
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  answer.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A new load begins with this event, and so does a tab that is closed. When a page objects to it, the browser asks. */
const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

describe.each(Object.keys(languages) as Language[])('products from a file in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const press = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }))

  async function choose(
    file = chosenFile(name, 'application/vnd.ms-excel', 'code\r\nA\r\n'),
    history = createMemoryHistory({ initialEntries: ['/ziwi/products/import'] }),
  ) {
    if (!screen.queryByLabelText(t('ProductsImport.choose'))) {
      rememberLanguage(language)
      render(<RouterProvider router={createAppRouter(history)} />)
    }
    fireEvent.change(await screen.findByLabelText(t('ProductsImport.choose')), { target: { files: [file] } })
  }

  test('are only looked at first, and saved at the second press', async () => {
    answer.mockImplementation(() => Promise.resolve(Response.json(found)))
    await choose()

    expect(await screen.findByText(t('ProductsImport.wouldChange', { name: shown }))).toBeDefined()
    const numbers = screen.getAllByRole('definition').map(({ textContent }) => textContent)
    expect(numbers).toEqual([1, 3, 1200, 2500].map((number) => new Intl.NumberFormat(language).format(number)))
    // As CSV, whatever the browser takes the file for.
    expect(sent).toEqual([{ path: '/api/admin/ziwi/products/file/look', type: 'text/csv', body: 'code\r\nA\r\n' }])

    press(t('ProductsImport.save'))
    expect(await screen.findByText(t('ProductsImport.saved', { name: shown }))).toBeDefined()
    expect(sent[1]).toMatchObject({ path: `/api/admin/ziwi/products/file?seen=${seen}`, body: 'code\r\nA\r\n' })
    expect(screen.queryByRole('button', { name: t('ProductsImport.save') })).toBeNull()
  })

  test('let the browser ask at a new load while they are looked at and saved, and hold nobody back', async () => {
    let arrive: (answer: Response) => void = () => {}
    answer.mockImplementation(() => new Promise((resolve) => (arrive = resolve)))
    window.history.replaceState(null, '', '/ziwi/products/import')
    const history = createBrowserHistory()
    try {
      await choose(undefined, history)
      await screen.findByText(t('ProductsImport.checking', { name: shown }))
      expect(browserAsks()).toBe(true)
      arrive(Response.json(found))
      await screen.findByText(t('ProductsImport.wouldChange', { name: shown }))
      expect(browserAsks()).toBe(false)

      press(t('ProductsImport.save'))
      await screen.findByText(t('ProductsImport.saving', { name: shown }))
      expect(browserAsks()).toBe(true)
      // It is saved all the same, whatever page of the shop is open.
      const arriveSave = arrive
      fireEvent.click(screen.getByRole('link', { name: t('Menu.reports') }))
      await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })
      expect(browserAsks()).toBe(true)
      arriveSave(Response.json(found))
      await vi.waitFor(() => expect(browserAsks()).toBe(false))
    } finally {
      history.destroy()
    }
  })

  test('say how many prices change before anything is saved, and what is counted', async () => {
    const onlyPrices = { ...nothing, changedProducts: 1, changedPrices: 3 }
    answer.mockImplementation(() => Promise.resolve(Response.json(onlyPrices)))
    await choose()

    const prices = await screen.findByText(t('ProductsImport.changedPrices'))
    expect(prices.nextElementSibling!.textContent).toBe('3')
    expect(screen.getByText(t('ProductsImport.pricesCounted'))).toBeDefined()
    expect(screen.getByRole('button', { name: t('ProductsImport.save') })).toBeDefined()
    expect(sent).toHaveLength(1)
  })

  test('cannot be saved when nothing would change', async () => {
    answer.mockImplementation(() => Promise.resolve(Response.json(nothing)))
    await choose()

    expect(await screen.findByText(t('ProductsImport.nothing', { name: shown }))).toBeDefined()
    expect(screen.queryByRole('button', { name: t('ProductsImport.save') })).toBeNull()
  })

  test('cannot be saved with a fault, and each one says its row, its column and what is wrong', async () => {
    const wrong: WrongField[] = [
      { field: '/3/price_GBP', code: 'not-valid' },
      { field: '/4', code: 'too-long' },
      { field: '/5/pieces', code: 'changed' },
      { field: '/variants/A~1B/price_EUR', code: 'missing' },
    ]
    answer.mockImplementation(() => Promise.resolve(Response.json({ ...found, wrong })))
    await choose()

    expect(await screen.findByText(plain(t('ProductsImport.faulty', { name: shown, count: 4 })))).toBeDefined()
    expect(
      screen
        .getAllByRole('listitem')
        .slice(-4)
        .map(({ textContent }) => textContent),
    ).toEqual([
      t('ProductsImport.cell', { row: '3', column: '\u2068price_GBP\u2069' }) + t('FieldCode.not-valid'),
      t('ProductsImport.row', { row: '4' }) + t('ProductsImport.tooManyCells'),
      t('ProductsImport.cell', { row: '5', column: '\u2068pieces\u2069' }) + t('ProductsImport.piecesChanged'),
      t('ProductsImport.variant', { code: '\u2068A/B\u2069', column: '\u2068price_EUR\u2069' }) +
        t('FieldCode.missing'),
    ])
    expect(screen.queryByRole('button', { name: t('ProductsImport.save') })).toBeNull()
  })

  test.each([
    ['not in UTF-8', { field: '', code: 'not-utf-8' }, () => plain(t('FieldCode.not-utf-8'))],
    ['without its first row', { field: '/1/code', code: 'missing' }, () => t('ProductsImport.noHead')],
    ['with an unknown column', { field: '/1/colour', code: 'unknown' }, () => t('ProductsImport.unknownColumn')],
    ['with an open quotation mark', { field: '/7', code: 'not-valid' }, () => t('ProductsImport.brokenRow')],
  ] as [string, WrongField, () => string][])('say it when the file is %s', async (_, fault, words) => {
    answer.mockImplementation(() => Promise.resolve(refused([fault], 400)))
    await choose()

    expect(await screen.findByText(words())).toBeDefined()
  })

  test('are checked again when somebody saved one of them meanwhile', async () => {
    answer
      .mockResolvedValueOnce(Response.json(found))
      .mockResolvedValueOnce(refused([{ field: 'seen', code: 'changed' }]))
      .mockResolvedValue(Response.json(nothing))
    await choose()
    await screen.findByText(t('ProductsImport.wouldChange', { name: shown }))
    press(t('ProductsImport.save'))

    expect(await screen.findByText(t('ProductsImport.changed', { name: shown }))).toBeDefined()
    expect(screen.queryByRole('button', { name: t('ProductsImport.save') })).toBeNull()
    press(t('ProductsImport.checkAgain'))
    expect(await screen.findByText(t('ProductsImport.nothing', { name: shown }))).toBeDefined()
    expect(sent.at(-1)!.path).toBe('/api/admin/ziwi/products/file/look')
  })

  test('say how to go on when there are too many of them, or the minute is over', async () => {
    answer.mockResolvedValueOnce(refused([{ field: '', code: 'too-long' }], 400))
    await choose()
    const tooMany = t('ProductsImport.tooManyRows', { name: shown, most: 12_000 })
    expect(await screen.findByText((_, line) => line?.textContent === tooMany && line.tagName === 'P')).toBeDefined()

    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(AbortSignal.abort())
    answer.mockRejectedValueOnce(new DOMException('Over.', 'TimeoutError'))
    await choose()
    expect(await screen.findByText(t('ProductsImport.tooSlow', { name: shown }))).toBeDefined()
  })

  test('are not certain to be saved, nor not to be, when the minute was over at the second press', async () => {
    answer.mockResolvedValueOnce(Response.json(found)).mockRejectedValueOnce(new DOMException('Over.', 'TimeoutError'))
    await choose()
    await screen.findByText(t('ProductsImport.wouldChange', { name: shown }))
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(AbortSignal.abort())
    press(t('ProductsImport.save'))

    expect(await screen.findByText(plain(t('ProductsImport.lostSave', { name: shown })))).toBeDefined()
    expect(screen.getByRole('button', { name: t('ProductsImport.checkAgain') })).toBeDefined()
    expect(screen.queryByText(t('ProductsImport.tooSlow', { name: shown }))).toBeNull()
  })

  test('never look saved when no answer came to the save', async () => {
    answer.mockResolvedValueOnce(Response.json(found)).mockRejectedValue(new TypeError('gone'))
    await choose()
    await screen.findByText(t('ProductsImport.wouldChange', { name: shown }))
    press(t('ProductsImport.save'))

    expect(await screen.findByText(plain(t('ProductsImport.lostSave', { name: shown })))).toBeDefined()
    expect(screen.queryByText(t('ProductsImport.saved', { name: shown }))).toBeNull()
  })

  test('are checked again when somebody else is saving one of them, at the first press or at the second', async () => {
    const beingSaved = () => Response.json({ type: '/problems/being-saved', status: 503 }, { status: 503 })
    answer
      .mockResolvedValueOnce(beingSaved())
      .mockResolvedValueOnce(Response.json(found))
      .mockResolvedValueOnce(beingSaved())
    await choose()
    expect(await screen.findByText(t('ProductsImport.beingSaved', { name: shown }))).toBeDefined()

    press(t('ProductsImport.checkAgain'))
    await screen.findByText(t('ProductsImport.wouldChange', { name: shown }))
    press(t('ProductsImport.save'))
    expect(await screen.findByText(t('ProductsImport.beingSaved', { name: shown }))).toBeDefined()
    expect(screen.queryByRole('button', { name: t('ProductsImport.save') })).toBeNull()
  })

  test('wait for another file, and one over 20 MB is not even sent', async () => {
    answer.mockResolvedValue(Response.json({ status: 503 }, { status: 503 }))
    await choose()
    expect(await screen.findByText(t('ProductsImport.busy', { name: shown }))).toBeDefined()

    const big = chosenFile(name)
    Object.defineProperty(big, 'size', { value: 20 * 1024 * 1024 + 1 })
    await choose(big)
    expect(await screen.findByText(t('ProductsImport.tooBig', { name: shown }))).toBeDefined()
    expect(sent).toHaveLength(1)
  })
})

test('a file with products has a minute, and of very many faults the page shows the first hundred', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout')
  const wrong = Array.from({ length: 250 }, (_, at): WrongField => ({ field: `/${at + 2}/size`, code: 'unknown' }))
  answer.mockResolvedValue(Response.json({ ...found, wrong }))
  const t = createTranslator({ locale: 'en', messages: languages.en.texts, namespace: 'ProductsImport' })
  render(
    <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/import'] }))} />,
  )
  fireEvent.change(await screen.findByLabelText(t('choose')), { target: { files: [chosenFile(name)] } })

  expect(await screen.findByText(t('more', { count: 150 }))).toBeDefined()
  expect(timeout).toHaveBeenLastCalledWith(60_000)
})
