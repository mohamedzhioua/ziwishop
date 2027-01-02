import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProduct, Category, CategoryList, ProblemDetails, SizeList } from '@ziwishop/api-client'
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
const category = (id: string, name: string, parentId: string | null = null, texts = names({ en: name })): Category => ({
  id,
  version: 1,
  parentId,
  address: id,
  texts,
})
// The ids are in another order than the tree.
const women = category('id-5', 'Women', null, names({ ar: 'نساء', fr: 'Femme', en: 'Women' }))
const dresses = category('id-4', 'Dresses', women.id)
const summer = category('id-2', 'Summer', dresses.id)
const girls = category('id-3', 'Girls')
const girlsDresses = category('id-1', 'Dresses', girls.id)
const gifts = category('id-6', 'Gifts')
const tree = [women, dresses, summer, girls, girlsDresses, gifts]

const kaftan: AdminProduct = {
  id: 'id-kaftan',
  version: 4,
  state: 'not-shown',
  texts: names({ ar: 'قفطان', fr: 'Caftan', en: 'Kaftan' }).map((text) => ({ ...text, description: null })),
  colours: [],
  categories: [summer.id],
  collections: [],
  facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
  sizeGuideId: null,
  stock: [],
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const answerTree = (...categories: Category[]) => answer({ categories, mainLanguage: 'en' } satisfies CategoryList)

beforeEach(() => {
  list.mockImplementation(() => answerTree(...tree))
  read.mockImplementation(() => answer(kaftan))
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method === 'PUT') return save(await request.json())
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return answer({ sizes: [] } satisfies SizeList)
    if (pathname === '/api/admin/ziwi/collections') return answer({ collections: [], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/facts') return answer({ fibres: [], countries: [] })
    if (pathname === '/api/admin/ziwi/size-guides') return answer({ sizeGuides: [], mainLanguage: 'en' })
    return pathname === '/api/admin/ziwi/categories' ? list() : read()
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

describe.each(Object.keys(languages) as Language[])('the categories of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const womenName = { ar: 'نساء', fr: 'Femme', en: 'Women' }[reader]
  const part = () => within(screen.getByRole('group', { name: t('Categories.title') }))
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  /** What stands above the tree: each one that the product is in, with those above it. */
  const chosen = () =>
    part()
      .queryAllByRole('listitem')
      .map(({ textContent }) => textContent)
  /** Opens a person, as somebody does who looks for a type there. */
  const openPerson = (name: string) => {
    const summary = [...document.querySelectorAll('summary')].find(({ textContent }) => textContent === name)!
    summary.parentElement!.setAttribute('open', '')
  }
  const box = (name: string, description?: string) =>
    part().getByRole<HTMLInputElement>('checkbox', { name, description })

  async function open() {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/id-kaftan'] }))
    render(<RouterProvider router={router} />)
    await screen.findByRole('group', { name: t('Categories.title') })
  }

  test('are offered person by person, each with those above it, so that no two look the same', async () => {
    await open()
    expect(chosen()).toEqual([`${womenName} › Dresses › Summer`])
    const persons = [...document.querySelectorAll('summary')].map(({ textContent }) => textContent)
    expect(persons).toEqual([womenName, 'Girls'])

    openPerson(womenName)
    openPerson('Girls')
    const boxes = part()
      .getAllByRole<HTMLInputElement>('checkbox')
      .map(({ labels, checked }) => [labels![0]!.textContent, checked])
    expect(boxes).toEqual([
      [womenName, false],
      [`${womenName} › Dresses`, false],
      [`${womenName} › Dresses › Summer`, true],
      ['Girls', false],
      ['Girls › Dresses', false],
      // Nothing stands under it, so there is nothing to open.
      ['Gifts', false],
    ])
    // A name in another language than the page says which one it is.
    const label = box(`${womenName} › Dresses`).labels![0]!
    expect(within(label).getByText('Dresses').lang).toBe(reader === 'en' ? '' : 'en')
  })

  test('go out with the one save of the product', async () => {
    save.mockImplementation((sent) => answer({ ...kaftan, ...(sent as object), version: 5 }))
    await open()
    openPerson(womenName)
    openPerson('Girls')
    fireEvent.click(box('Girls › Dresses'))
    fireEvent.click(box('Gifts'))
    fireEvent.click(box(`${womenName} › Dresses › Summer`))
    expect(chosen()).toEqual(['Girls › Dresses', 'Gifts'])
    press(t('Form.save'))

    await screen.findByText(t('Form.saved'))
    const { version, texts, colours } = kaftan
    const categories = [girlsDresses.id, gifts.id]
    expect(save.mock.calls).toEqual([
      [{ version, texts, colours, categories, collections: [], facts: kaftan.facts, sizeGuideId: null }],
    ])
    expect(chosen()).toEqual(['Girls › Dresses', 'Gifts'])
  })

  test('are nothing to save when one was ticked and unticked again, in whatever order', async () => {
    read.mockImplementation(() => answer({ ...kaftan, categories: [summer.id, gifts.id] }))
    await open()
    openPerson(womenName)
    // The one that is saved goes away and comes back, and with it comes another one that goes away again.
    for (const name of [`${womenName} › Dresses › Summer`, womenName]) fireEvent.click(box(name))
    for (const name of [`${womenName} › Dresses › Summer`, womenName]) fireEvent.click(box(name))
    fireEvent.click(screen.getByRole('link', { name: t('Menu.reports') }))
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.reports') })).toBeDefined()
  })

  test('say when a product is in none, and lead to the tree beside this page, also when it is empty', async () => {
    list.mockImplementation(() => answerTree())
    read.mockImplementation(() => answer({ ...kaftan, categories: [] }))
    await open()
    expect(part().getByText(t('Categories.none'))).toBeDefined()
    expect(part().getByText(t('Categories.empty'))).toBeDefined()
    expect(part().queryByRole('checkbox')).toBeNull()
    const link = part().getByRole<HTMLAnchorElement>('link', { name: t('Categories.list') })
    expect([link.pathname, link.target]).toEqual(['/ziwi/content/categories', '_blank'])

    list.mockImplementation(() => answerTree(gifts))
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    fireEvent.click(await part().findByRole('checkbox', { name: 'Gifts' }))
    expect(chosen()).toEqual(['Gifts'])
    expect(part().getByText(t('Categories.choose'))).toBeDefined()
  })

  test('name one that is not there any more, with the keyboard on it, until somebody unticks it', async () => {
    const fields = [{ field: '/categories/0', code: 'unknown' as const }]
    const problem: ProblemDetails = { type: '/problems/refused', title: '', status: 409, detail: '', fields }
    save.mockImplementation(() => answer(problem, problem.status))
    await open()
    openPerson('Girls')
    fireEvent.click(box('Girls › Dresses'))
    // Somebody takes it away in this moment, so the tree on this page still has it.
    press(t('Form.save'))
    await screen.findByText(t('Form.refused'))
    const wrong = box('Girls › Dresses', t('Categories.gone'))
    expect([wrong.checked, wrong.ariaInvalid]).toEqual([true, 'true'])
    expect(document.activeElement).toBe(wrong)

    fireEvent.click(wrong)
    expect(screen.queryByText(t('Categories.gone'))).toBeNull()
    expect(chosen()).toEqual([`${womenName} › Dresses › Summer`])
    // It is not there any more. The keyboard goes on in the same part of the page.
    expect(document.activeElement).toBe(screen.getByRole('group', { name: t('Categories.title') }))
  })

  test('keep one that is not in the tree any more on the page, so that it can be unticked', async () => {
    list.mockImplementation(() => answerTree(girls))
    await open()
    const wrong = box(t('Categories.category'), t('Categories.gone'))
    expect(wrong.checked).toBe(true)
    fireEvent.click(wrong)
    expect(part().getByText(t('Categories.none'))).toBeDefined()
  })
})
