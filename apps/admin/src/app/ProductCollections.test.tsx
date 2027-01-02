import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProduct, Collection, CollectionList, ProblemDetails, SizeList } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const list = vi.fn<() => Promise<Response>>()
const read = vi.fn<() => Promise<Response>>()
const save = vi.fn<(sent: unknown) => Promise<Response>>()

const names = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: given[language] ?? null }))
const collection = (id: string, name: string, texts = names({ en: name })): Collection => ({
  id,
  version: 1,
  address: id,
  texts,
})
// The ids are in another order than the list.
const summer = collection('id-3', 'Summer', names({ ar: 'الصيف', fr: 'Été', en: 'Summer' }))
const gifts = collection('id-1', 'Gifts')
const party = collection('id-2', 'Party')

const kaftan: AdminProduct = {
  id: 'id-kaftan',
  version: 4,
  state: 'not-shown',
  texts: names({ ar: 'قفطان', fr: 'Caftan', en: 'Kaftan' }).map((text) => ({ ...text, description: null })),
  colours: [],
  categories: [],
  collections: [gifts.id],
  facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
  sizeGuideId: null,
  stock: [],
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const answerList = (...collections: Collection[]) =>
  answer({ collections, mainLanguage: 'en' } satisfies CollectionList)

beforeEach(() => {
  list.mockImplementation(() => answerList(summer, gifts, party))
  read.mockImplementation(() => answer(kaftan))
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method === 'PUT') return save(await request.json())
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return answer({ sizes: [] } satisfies SizeList)
    if (pathname === '/api/admin/ziwi/categories') return answer({ categories: [], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/facts') return answer({ fibres: [], countries: [] })
    if (pathname === '/api/admin/ziwi/size-guides') return answer({ sizeGuides: [], mainLanguage: 'en' })
    return pathname === '/api/admin/ziwi/collections' ? list() : read()
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  list.mockReset()
  read.mockReset()
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the collections of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const summerName = { ar: 'الصيف', fr: 'Été', en: 'Summer' }[reader]
  const group = () => screen.getByRole('group', { name: t('Collections.title') })
  const box = (name: string, description?: string) =>
    within(group()).getByRole<HTMLInputElement>('checkbox', { name, description })
  const boxes = () =>
    within(group())
      .queryAllByRole<HTMLInputElement>('checkbox')
      .map(({ labels, checked }) => [labels![0]!.textContent, checked])

  async function open() {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/id-kaftan'] }))
    render(<RouterProvider router={router} />)
    await screen.findByRole('group', { name: t('Collections.title') })
  }

  test('are ticked in the list of the shop, and go out with the one save of the product', async () => {
    save.mockImplementation((sent) => answer({ ...kaftan, ...(sent as object), version: 5 }))
    await open()
    expect(boxes()).toEqual([
      [summerName, false],
      ['Gifts', true],
      ['Party', false],
    ])
    for (const name of [summerName, 'Gifts', 'Party']) fireEvent.click(box(name))
    fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))

    await screen.findByText(t('Form.saved'))
    const { version, texts, colours, categories, facts } = kaftan
    const collections = [party.id, summer.id]
    expect(save.mock.calls).toEqual([[{ version, texts, colours, categories, collections, facts, sizeGuideId: null }]])
    expect(boxes()).toEqual([
      [summerName, true],
      ['Gifts', false],
      ['Party', true],
    ])
  })

  test('are nothing to save when one was ticked and unticked again, in whatever order', async () => {
    read.mockImplementation(() => answer({ ...kaftan, collections: [gifts.id, summer.id] }))
    await open()
    // The one that is saved goes away and comes back, and with it comes another one that goes away again.
    for (const name of ['Gifts', 'Party', 'Gifts', 'Party']) fireEvent.click(box(name))
    // Nobody is asked before this page goes.
    fireEvent.click(screen.getByRole('link', { name: t('Menu.reports') }))
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })).toBeDefined()
  })

  test('say when the shop has none, and lead to the list beside this page', async () => {
    list.mockImplementation(() => answerList())
    read.mockImplementation(() => answer({ ...kaftan, collections: [] }))
    await open()
    expect(within(group()).getByText(t('Collections.empty'))).toBeDefined()
    expect(boxes()).toEqual([])
    const link = within(group()).getByRole<HTMLAnchorElement>('link', { name: t('Collections.list') })
    expect([link.pathname, link.target]).toEqual(['/ziwi/content/collections', '_blank'])

    list.mockImplementation(() => answerList(party))
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    fireEvent.click(await within(group()).findByRole('checkbox', { name: 'Party' }))
    expect(boxes()).toEqual([['Party', true]])
    expect(within(group()).getByText(t('Collections.choose'))).toBeDefined()
  })

  test('name one that is not there any more, with the keyboard on it, until somebody unticks it', async () => {
    const fields = [{ field: '/collections/1', code: 'unknown' as const }]
    const problem: ProblemDetails = { type: '/problems/refused', title: '', status: 409, detail: '', fields }
    save.mockImplementation(() => answer(problem, problem.status))
    await open()
    fireEvent.click(box('Party'))
    // Somebody takes it away in this moment, so the list on this page still has it.
    fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))
    await screen.findByText(t('Form.refused'))
    const wrong = box('Party', t('Collections.gone'))
    expect([wrong.checked, wrong.ariaInvalid]).toEqual([true, 'true'])
    expect(document.activeElement).toBe(wrong)

    fireEvent.click(wrong)
    expect(screen.queryByText(t('Collections.gone'))).toBeNull()
    // It is not there any more. The keyboard goes on in the same part of the page.
    expect(document.activeElement).toBe(group())
  })

  test('keep one that is not in the list any more on the page, so that it can be unticked', async () => {
    list.mockImplementation(() => answerList(summer))
    await open()
    fireEvent.click(box(t('Collections.collection'), t('Collections.gone')))
    expect(boxes()).toEqual([[summerName, false]])
  })
})
