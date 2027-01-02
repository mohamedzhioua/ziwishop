import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import type { AdminProduct, ProblemDetails, SizeGuide, SizeGuideList, SizeList } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const read = vi.fn<() => Promise<Response>>()
const save = vi.fn<(sent: unknown) => Promise<Response>>()

const names = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: given[language] ?? null }))
const guide = (id: string, given: Partial<Record<Language, string>>): SizeGuide => ({
  id,
  version: 1,
  texts: names(given),
  measures: [],
})
const knitwear = guide('id-knitwear', { ar: 'كنزات', fr: 'Maille', en: 'Knitwear' })
const trousers = guide('id-trousers', { en: 'Trousers' })
const kaftan: AdminProduct = {
  id: 'id-kaftan',
  version: 4,
  state: 'not-shown',
  texts: names({ en: 'Kaftan' }).map((text) => ({ ...text, description: null })),
  colours: [],
  categories: [],
  collections: [],
  facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
  sizeGuideId: null,
  stock: [],
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}
const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))

beforeEach(() => {
  read.mockImplementation(() => answer(kaftan))
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method === 'PUT') return save(await request.json())
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return answer({ sizes: [] } satisfies SizeList)
    if (pathname === '/api/admin/ziwi/categories') return answer({ categories: [], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/collections') return answer({ collections: [], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/facts') return answer({ fibres: [], countries: [] })
    if (pathname !== '/api/admin/ziwi/size-guides') return read()
    return answer({ sizeGuides: [trousers, knitwear], mainLanguage: 'en' } satisfies SizeGuideList)
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  read.mockReset()
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the size guide of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const choice = () => screen.getByRole<HTMLSelectElement>('combobox', { name: t('SizeGuides.guide') })
  const choose = (value: string) => fireEvent.change(choice(), { target: { value } })
  const pressSave = () => fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))
  const isKept = async (at: number, sizeGuideId: string | null) => {
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(at))
    expect(save.mock.lastCall![0]).toMatchObject({ sizeGuideId })
    await screen.findByText(t('Form.saved'))
  }

  async function open() {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/id-kaftan'] }))
    render(<RouterProvider router={router} />)
    await screen.findByRole('combobox', { name: t('SizeGuides.guide') })
  }

  test('is one of all guides or none, is sent with the save, and can be taken away again', async () => {
    save.mockImplementation((sent) => answer({ ...kaftan, ...(sent as object), version: 5 }))
    await open()
    expect([...choice().options].map(({ text }) => text)).toEqual([
      t('SizeGuides.none'),
      'Trousers',
      knitwear.texts.find(({ language }) => language === reader)!.name,
    ])
    expect(choice().value).toBe('')
    expect(screen.getByRole('link', { name: t('SizeGuides.list') }).getAttribute('target')).toBe('_blank')

    choose(knitwear.id)
    pressSave()
    await isKept(1, knitwear.id)
    expect(choice().value).toBe(knitwear.id)

    choose('')
    pressSave()
    await isKept(2, null)
  })

  test('says why it was refused, until another one is chosen', async () => {
    const fields = [{ field: '/sizeGuideId', code: 'unknown' as const }]
    const refused: ProblemDetails = { type: '/problems/refused', title: '', status: 409, detail: '', fields }
    save.mockImplementation(() => answer(refused, 409))
    await open()
    choose(trousers.id)
    pressSave()

    await screen.findByText(t('FieldCode.unknown'))
    expect(document.activeElement).toBe(choice())
    expect(choice().ariaInvalid).toBe('true')
    choose(knitwear.id)
    expect(screen.queryByText(t('FieldCode.unknown'))).toBeNull()
  })

  test('stays when the list on the page is older than the guide', async () => {
    read.mockImplementation(() => answer({ ...kaftan, sizeGuideId: 'id-just-made' }))
    await open()
    expect(choice().value).toBe('id-just-made')
    expect(choice().selectedOptions[0]!.text).toBe(t('SizeGuides.guide'))
  })
})
