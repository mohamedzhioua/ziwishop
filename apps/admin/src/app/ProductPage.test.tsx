import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProduct, AdminProductList, ProblemDetails, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

type Text = AdminProduct['texts'][number]
type Kind = 'name' | 'description'

const list = vi.fn<() => Promise<Response>>()
const read = vi.fn<(id: string) => Promise<Response>>()
const save = vi.fn<(route: string, sent: unknown) => Promise<Response>>()

/** All three languages, in the order of the API. What is not given is missing. */
const texts = (given: Partial<Record<Language, Partial<Text>>>): Text[] =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: null, description: null, ...given[language] }))

const kaftan: AdminProduct = {
  id: 'id-kaftan',
  version: 4,
  texts: texts({ ar: { name: 'قفطان' }, en: { name: 'Kaftan', description: 'Cotton.' } }),
  mainLanguage: 'en',
}
const coat: AdminProduct = { ...kaftan, id: 'id-coat', version: 1, texts: texts({ en: { name: 'Coat' } }) }

const answer = (product: AdminProduct) => Promise.resolve(Response.json(product))
const answerList = (...products: AdminProduct[]) =>
  Promise.resolve(
    Response.json({
      products: products.map(({ id, texts }) => ({ id, texts, colours: [] })),
      page: 1,
      size: 24,
      total: products.length,
      mainLanguage: products[0]!.mainLanguage,
    } satisfies AdminProductList),
  )
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
function problem(status: 400 | 404 | 409, fields?: WrongField[]) {
  const type = { 400: '/problems/wrong-value', 404: 'about:blank', 409: '/problems/refused' }[status]
  return Promise.resolve(
    Response.json({ type, title: '', status, detail: '', fields } satisfies ProblemDetails, { status }),
  )
}

beforeEach(() => {
  list.mockImplementation(() => answerList(kaftan, coat))
  read.mockImplementation((id) => answer(id === coat.id ? coat : kaftan))
  vi.stubGlobal('fetch', async (request: Request) => {
    const route = new URL(request.url).pathname.replace('/api/admin/products', '')
    if (request.method !== 'GET') return save(`${request.method} ${route}`, await request.json())
    return route ? read(route.slice(1)) : list()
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

describe.each(Object.keys(languages) as Language[])('the page of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })

  const fields = (kind: Kind) =>
    within(screen.getByRole('group', { name: t(`Product.${kind}`) })).getAllByRole<HTMLInputElement>('textbox')
  const field = (kind: Kind, language: Language) => fields(kind).find(({ lang }) => lang === language)!
  const values = (kind: Kind) => Object.fromEntries(fields(kind).map(({ lang, value }) => [lang, value]))
  /** What a screen reader says about a field after its label. */
  const about = (kind: Kind, language: Language) =>
    (field(kind, language).getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
  const missing = (kind: Kind) =>
    fields(kind)
      .map(({ lang }) => lang as Language)
      .filter((language) => about(kind, language).includes(t('Product.missing')))

  const type = (kind: Kind, language: Language, value: string) =>
    fireEvent.change(field(kind, language), { target: { value } })
  const button = (name: string) => screen.queryByRole('button', { name })
  function press(name: string) {
    button(name)!.focus()
    fireEvent.click(button(name)!)
  }
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const kaftanName = { ar: 'قفطان', fr: 'Kaftan', en: 'Kaftan' }[reader]

  function open(address: string) {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }))
    render(<RouterProvider router={router} />)
    return router
  }
  async function openKaftan() {
    const router = open('/products/id-kaftan')
    await screen.findByRole('group', { name: t('Product.name') })
    return router
  }

  test('opens from the list, which says in which languages a text is missing, and marks each missing one', async () => {
    open('/products')
    const link = await screen.findByRole('link', { name: kaftanName })
    const row = link.closest('tr')!
    expect(row.textContent).toBe(`${kaftanName}${t('Products.missingTexts')}العربيةFrançais`)
    expect(within(row).getByText('العربية').lang).toBe('ar')

    fireEvent.click(link)
    await title(kaftanName)
    expect(values('name')).toEqual({ ar: 'قفطان', fr: '', en: 'Kaftan' })
    expect(values('description')).toEqual({ ar: '', fr: '', en: 'Cotton.' })
    expect(missing('name')).toEqual(['fr'])
    expect(missing('description')).toEqual(['ar', 'fr'])
    expect(button(t('Form.save'))).toBeNull()

    type('name', 'fr', 'Caftan')
    type('name', 'ar', ' ')
    expect(missing('name')).toEqual(['ar'])
  })

  test('has the main language first, and each text in its own direction', async () => {
    await openKaftan()
    for (const kind of ['name', 'description'] as const) {
      expect(fields(kind).map(({ lang, dir }) => [lang, dir])).toEqual([
        ['en', 'ltr'],
        ['ar', 'rtl'],
        ['fr', 'ltr'],
      ])
      expect(fields(kind).map((field) => field.labels![0]!.textContent)).toEqual(['English', 'العربية', 'Français'])
    }
    expect(about('name', 'en')).toEqual([t('Product.mainLanguage')])
  })

  test('takes the main language from the API, also for a new product', async () => {
    const inArabic: AdminProduct = { ...kaftan, mainLanguage: 'ar' }
    list.mockImplementation(() => answerList(inArabic))
    read.mockImplementation(() => answer(inArabic))
    const router = await openKaftan()
    expect(fields('name').map(({ lang }) => lang)).toEqual(['ar', 'fr', 'en'])
    expect(about('name', 'ar')).toEqual([t('Product.mainLanguage')])

    await act(() => router.navigate({ to: '/products/new' }))
    await title(t('Product.new'))
    await vi.waitFor(() => expect(fields('name').map(({ lang }) => lang)).toEqual(['ar', 'fr', 'en']))
  })

  test('keeps a new product with its name alone, then opens its page with what is missing', async () => {
    const scarf: AdminProduct = { ...coat, id: 'id-scarf', texts: texts({ en: { name: 'Scarf' } }) }
    save.mockImplementation(() => answer(scarf))
    read.mockImplementation(() => answer(scarf))
    const router = open('/products')
    fireEvent.click(await screen.findByRole('link', { name: t('Products.add') }))
    await title(t('Product.new'))
    await screen.findByRole('group', { name: t('Product.name') })
    expect(button(t('Form.save'))).toBeNull()
    // Nobody has typed yet, so it does not complain.
    expect([...missing('name'), ...missing('description')]).toEqual([])
    type('name', 'en', 'Scarf')
    press(t('Form.save'))

    const opened = await title('Scarf')
    expect(save.mock.calls).toEqual([['POST ', { texts: scarf.texts }]])
    expect(router.state.location.pathname).toBe('/products/id-scarf')
    await vi.waitFor(() => expect(document.activeElement).toBe(opened))
    expect(missing('name')).toEqual(['ar', 'fr'])
    expect(missing('description')).toEqual(['en', 'ar', 'fr'])
    expect(button(t('Form.save'))).toBeNull()

    // It is a known product from now on.
    type('name', 'fr', 'Écharpe')
    press(t('Form.save'))
    const sent = { version: 1, texts: texts({ fr: { name: 'Écharpe' }, en: { name: 'Scarf' } }) }
    await vi.waitFor(() => expect(save.mock.lastCall).toEqual(['PUT /id-scarf', sent]))

    // The empty form is not behind it: "back" leads to the list.
    list.mockImplementation(() => answerList(scarf, kaftan, coat))
    act(() => router.history.back())
    expect(await screen.findByRole('link', { name: 'Scarf' })).toBeDefined()
  })

  test('sends the version that was opened, and keeps what was typed when somebody else saved meanwhile', async () => {
    const theirs = { ar: { name: 'قفطان طويل' }, fr: { name: 'Caftan long' }, en: { name: 'Long kaftan' } }
    const theirTitle = () => title(theirs[reader].name)
    save.mockImplementation(() => problem(409, [{ field: '/version', code: 'changed' }]))
    await openKaftan()
    type('description', 'ar', 'قطن.')

    read.mockImplementation(() => answer({ ...kaftan, version: 5, texts: texts(theirs) }))
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    await theirTitle()
    press(t('Form.save'))
    const changed = await screen.findByText(t('Form.changed'))
    expect(document.activeElement).toBe(changed)
    const mine = { ar: { name: 'قفطان', description: 'قطن.' }, en: { name: 'Kaftan', description: 'Cotton.' } }
    expect(save.mock.calls).toEqual([['PUT /id-kaftan', { version: 4, texts: texts(mine) }]])
    expect(values('name')).toEqual({ ar: 'قفطان', fr: '', en: 'Kaftan' })
    expect(values('description')).toEqual({ ar: 'قطن.', fr: '', en: 'Cotton.' })
    expect(button(t('Form.save'))).toBeNull()

    press(t('Form.openNew'))
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
    await theirTitle()
    expect(values('name')).toEqual({ ar: 'قفطان طويل', fr: 'Caftan long', en: 'Long kaftan' })
    expect(values('description')).toEqual({ ar: '', fr: '', en: '' })
  })

  test('puts each reason beside its field, and it goes when that field is changed', async () => {
    save.mockImplementation(() =>
      problem(400, [
        { field: '/texts/0/description', code: 'too-long' },
        { field: '/texts/2/name', code: 'missing' },
      ]),
    )
    await openKaftan()
    type('name', 'en', '')
    type('description', 'ar', 'طويل')
    press(t('Form.save'))

    expect(await screen.findByText(t('Form.refused'))).toBeDefined()
    // The first one on the page, not the first one in the answer.
    expect(document.activeElement).toBe(field('name', 'en'))
    expect(about('name', 'en')).toContain(t('FieldCode.missing'))
    expect(about('description', 'ar')).toEqual([t('FieldCode.too-long')])
    const wrong = [...fields('name'), ...fields('description')].filter((field) => field.ariaInvalid === 'true')
    expect(wrong).toEqual([field('name', 'en'), field('description', 'ar')])
    expect(values('description')).toEqual({ ar: 'طويل', fr: '', en: 'Cotton.' })

    type('name', 'en', 'Kaftan')
    expect(screen.queryByText(t('FieldCode.missing'))).toBeNull()
    expect(about('description', 'ar')).toEqual([t('FieldCode.too-long')])
  })

  test('says what to do when a save gets no answer: a new product may be in the list already', async () => {
    save.mockImplementation(noAnswer)
    const router = await openKaftan()
    type('name', 'fr', 'Caftan')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.notConfirmed'))).toBeDefined()

    await act(() => router.navigate({ to: '/products/new' }))
    await screen.findByRole('group', { name: t('Product.name') })
    type('name', 'en', 'Scarf')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.notConfirmedNew'))).toBeDefined()
    expect(values('name')).toEqual({ ar: '', fr: '', en: 'Scarf' })
  })

  test('asks for the list again after a save, and never shows the old name there', async () => {
    const names = { ar: { name: 'عباءة' }, fr: { name: 'Abaya' }, en: { name: 'Abaya' } }
    save.mockImplementation(() => answer({ ...kaftan, version: 5, texts: texts(names) }))
    open('/products')
    fireEvent.click(await screen.findByRole('link', { name: kaftanName }))
    await title(kaftanName)
    type('name', 'en', 'Abaya')
    press(t('Form.save'))
    await title(names[reader].name)
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()

    list.mockImplementation(() => new Promise(() => {}))
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
    await title(t('Menu.products'))
    expect(screen.getByText(t('List.loading'))).toBeDefined()
    expect(screen.queryByRole('table')).toBeNull()
  })

  test('keeps what was saved when an answer from before the save comes late', async () => {
    let arrive = () => {}
    const saved: AdminProduct = { ...kaftan, version: 5, texts: texts({ en: { name: 'Abaya' } }) }
    save.mockImplementation(() => answer(saved))
    await openKaftan()
    type('name', 'en', 'Abaya')
    read.mockImplementation(() => new Promise((done) => (arrive = () => done(Response.json(kaftan)))))
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    press(t('Form.save'))
    await title('Abaya')

    act(() => arrive())
    await expect(screen.findByDisplayValue('Kaftan', undefined, { timeout: 200 })).rejects.toThrow()
    expect(values('name')).toEqual({ ar: '', fr: '', en: 'Abaya' })
  })

  test('never takes what was typed for one product to another one', async () => {
    const router = await openKaftan()
    type('name', 'en', 'Typed for the kaftan')
    await act(() => router.navigate({ to: '/products/$id', params: { id: 'id-coat' } }))
    await title('Coat')
    expect(values('name')).toEqual({ ar: '', fr: '', en: 'Coat' })
    expect(button(t('Form.save'))).toBeNull()
  })

  test.each([
    ['no product has this id', () => problem(404)],
    ['this is no id', () => problem(400, [{ field: 'id', code: 'not-valid' }])],
  ])('says that there is no such page when the API says: %s', async (_, says) => {
    read.mockImplementation(says)
    open('/products/unknown')
    expect(await title(t('Page.notFound'))).toBeDefined()
  })

  test('says when it could not be loaded, and asks again', async () => {
    read.mockImplementation(noAnswer)
    open('/products/id-kaftan')
    expect(await screen.findByText(t('Page.failed'))).toBeDefined()
    expect(screen.queryByRole('textbox')).toBeNull()

    read.mockImplementation(() => answer(kaftan))
    press(t('List.tryAgain'))
    await title(kaftanName)
    expect(values('name')).toEqual({ ar: 'قفطان', fr: '', en: 'Kaftan' })
    expect(screen.queryByText(t('Page.failed'))).toBeNull()
  })
})
