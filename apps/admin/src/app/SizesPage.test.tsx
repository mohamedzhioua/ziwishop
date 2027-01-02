import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProductList, ProblemDetails, SizeList, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './SizesPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const list = vi.fn<() => Promise<Response>>()
const listProducts = vi.fn<() => Promise<Response>>()
const save = vi.fn<(sent: unknown) => Promise<Response>>()

const texts = (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: null }))
const small = { id: 'id-small', version: 1, name: 'S', texts }
const medium = { id: 'id-medium', version: 3, name: 'M', texts }
const large = { id: 'id-large', version: 1, name: 'L', texts }

const sizes = (...sizes: SizeList['sizes']) => Promise.resolve(Response.json({ sizes } satisfies SizeList))
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
function problem(status: 400 | 409, fields: WrongField[]) {
  const type = status === 400 ? '/problems/wrong-value' : '/problems/refused'
  return Promise.resolve(
    Response.json({ type, title: '', status, detail: '', fields } satisfies ProblemDetails, { status }),
  )
}

beforeEach(() => {
  list.mockImplementation(() => sizes(small, medium, large))
  // One product, in the size S.
  const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
  const variants = [{ id: 'id-variant', size: 'S', code: 'COAT-S', prices: [], forSale: true }]
  const coat: AdminProductList['products'][number] = {
    id: 'id-coat',
    state: 'not-shown',
    texts: names('Coat').map((text) => ({ ...text, description: null })),
    colours: [{ address: null, missing: ['size-for-sale'], texts: names('Navy'), variants }],
  }
  const products: AdminProductList = { products: [coat], page: 1, size: 24, total: 1, mainLanguage: 'en' }
  listProducts.mockImplementation(() => Promise.resolve(Response.json(products)))
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method === 'PUT') return save(await request.json())
    return request.url.endsWith('/sizes') ? list() : listProducts()
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  list.mockReset()
  listProducts.mockReset()
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the list of sizes in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const field = (place: number, description?: string) =>
    screen.getByRole('textbox', { name: t('Sizes.size', { place }), description })
  const type = (place: number, name: string) => fireEvent.change(field(place), { target: { value: name } })
  // A browser hides the fields of a closed part, jsdom does not.
  const names = () =>
    screen
      .queryAllByRole<HTMLInputElement>('textbox')
      .filter((field) => !field.closest('details:not([open])'))
      .map(({ value }) => value)
  const button = (name: string) => screen.queryByRole('button', { name })
  function press(name: string) {
    button(name)!.focus()
    fireEvent.click(button(name)!)
  }

  async function open(address = '/products/sizes') {
    rememberLanguage(language)
    render(<RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))} />)
    await screen.findByRole('heading', { level: 1 })
  }
  async function openSizes() {
    await open()
    await screen.findByRole('textbox', { name: t('Sizes.size', { place: 1 }) })
  }

  test('opens from Products, from small to large, and leads back', async () => {
    await open('/products')
    fireEvent.click(await screen.findByRole('link', { name: t('Sizes.title') }))
    expect(await screen.findByRole('heading', { level: 1, name: t('Sizes.title') })).toBeDefined()
    expect(await screen.findByDisplayValue('L')).toBeDefined()
    expect(names()).toEqual(['S', 'M', 'L'])
    expect(button(t('Form.save'))).toBeNull()

    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
    expect(await screen.findByRole('heading', { level: 1, name: t('Menu.products') })).toBeDefined()
  })

  test('sends the whole list in its new order, then shows what the API kept, with its new versions', async () => {
    let arrive = () => {}
    const kept = [
      small,
      { ...medium, version: 4, name: 'Medium' },
      { id: 'id-new', version: 1, name: 'XL', texts },
      { ...large, version: 2 },
    ]
    save.mockImplementation(() => new Promise((done) => (arrive = () => done(sizes(...kept)))))
    await openSizes()

    type(2, 'Medium')
    press(t('Sizes.add'))
    expect(document.activeElement).toBe(field(4))
    type(4, ' XL ')
    press(t('Sizes.up', { place: 4 }))
    expect(names()).toEqual(['S', 'Medium', ' XL ', 'L'])
    // The keyboard goes with the size.
    expect(document.activeElement).toBe(button(t('Sizes.up', { place: 3 })))

    press(t('Form.save'))
    expect(await screen.findByText(t('Form.saving'))).toBeDefined()
    expect(button(t('Form.save'))).toBeNull()
    type(1, 'typed too late')
    expect(names()).toEqual(['S', 'Medium', ' XL ', 'L'])

    act(() => arrive())
    const saved = await screen.findByText(t('Form.saved'))
    expect(document.activeElement).toBe(saved)
    expect(names()).toEqual(['S', 'Medium', 'XL', 'L'])
    expect(button(t('Form.save'))).toBeNull()
    expect(save.mock.calls).toEqual([[{ sizes: [small, { ...medium, name: 'Medium' }, { name: ' XL ' }, large] }]])

    type(1, 'Small')
    press(t('Form.save'))
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.lastCall).toEqual([{ sizes: [{ ...small, name: 'Small' }, ...kept.slice(1)] }])
  })

  test.each([400, 409] as const)(
    'puts each reason of a %i beside its field and keeps what was typed',
    async (status) => {
      save.mockImplementation(() =>
        problem(status, [
          { field: '/sizes/1/name', code: 'taken' },
          { field: '/sizes/2/name', code: 'too-long' },
        ]),
      )
      await openSizes()
      type(2, 'S')
      press(t('Form.save'))

      const line = await screen.findByText(t('Form.refused'))
      expect(names()).toEqual(['S', 'S', 'L'])
      expect(document.activeElement).toBe(field(2, t('FieldCode.taken')))
      // The keyboard came to that field, so the line does not say its reason too.
      expect(line.textContent.trim()).toBe(t('Form.refused'))
      expect(field(3, t('FieldCode.too-long')).getAttribute('aria-invalid')).toBe('true')
      expect(field(1).getAttribute('aria-invalid')).toBe('false')

      // The reason belongs to the size, not to the place, and goes away when somebody corrects the size.
      press(t('Sizes.down', { place: 2 }))
      expect(field(3, t('FieldCode.taken'))).toBeDefined()
      type(3, 'M')
      expect(screen.queryByText(t('FieldCode.taken'))).toBeNull()
      expect(field(2, t('FieldCode.too-long'))).toBeDefined()
    },
  )

  test('says the reason in the line too when the wrong field has the keyboard already', async () => {
    save.mockImplementation(() => problem(409, [{ field: '/sizes/1/name', code: 'taken' }]))
    await openSizes()
    type(2, 'S')
    // Whoever presses Enter is in the field and stays there. A screen reader reads only a field that the keyboard comes to.
    field(2).focus()
    fireEvent.submit(field(2))

    const line = await screen.findByText(t('Form.refused'))
    expect(document.activeElement).toBe(field(2, t('FieldCode.taken')))
    expect(line.textContent).toBe(`${t('Form.refused')} ${t('FieldCode.taken')}`)
  })

  test('says that a name needs a letter or a digit', async () => {
    save.mockImplementation(() => problem(400, [{ field: '/sizes/1/name', code: 'not-valid' }]))
    await openSizes()
    type(2, '–')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.notAName'))).toBeDefined()
    expect(document.activeElement).toBe(field(2, t('Form.notAName')))
  })

  test('says that somebody else changed the list, keeps what was typed, and opens the new list when asked', async () => {
    save.mockImplementation(() => problem(409, [{ field: '/sizes', code: 'changed' }]))
    await openSizes()
    type(3, 'Large')
    press(t('Form.save'))

    const changed = await screen.findByText(t('Form.changed'))
    expect(document.activeElement).toBe(changed)
    expect(names()).toEqual(['S', 'M', 'Large'])
    // It would be refused again.
    expect(button(t('Form.save'))).toBeNull()

    list.mockImplementation(() => sizes(small, medium, large, { id: 'id-other', version: 1, name: 'XL', texts }))
    press(t('Form.openNew'))
    expect(await screen.findByDisplayValue('XL')).toBeDefined()
    expect(names()).toEqual(['S', 'M', 'L', 'XL'])
    expect(screen.queryByText(t('Form.changed'))).toBeNull()
  })

  test('asks for the list of products again after a save, and never shows the old name of a size there', async () => {
    save.mockImplementation(() => sizes({ ...small, version: 2, name: 'Small' }, medium, large))
    await open('/products')
    expect(await screen.findByRole('cell', { name: 'S' })).toBeDefined()
    fireEvent.click(screen.getByRole('link', { name: t('Sizes.title') }))
    await screen.findByDisplayValue('S')
    type(1, 'Small')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()

    listProducts.mockImplementation(() => new Promise(() => {}))
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
    await screen.findByRole('heading', { level: 1, name: t('Menu.products') })
    expect(screen.getByText(t('List.loading'))).toBeDefined()
    expect(screen.queryByRole('table')).toBeNull()
  })

  test('says that a save without an answer is not certain, and sends it again', async () => {
    save.mockImplementation(noAnswer)
    await openSizes()
    type(1, 'Small')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.notConfirmed'))).toBeDefined()
    expect(names()).toEqual(['Small', 'M', 'L'])

    save.mockImplementation(() => sizes({ ...small, name: 'Small' }, medium, large))
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    expect(save).toHaveBeenCalledTimes(2)
  })

  test('says that somebody else is saving, keeps what was typed, and sends it again', async () => {
    save.mockResolvedValueOnce(Response.json({ type: '/problems/being-saved', status: 503 }, { status: 503 }))
    await openSizes()
    type(1, 'Small')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.beingSaved'))).toBeDefined()
    expect(names()).toEqual(['Small', 'M', 'L'])

    save.mockImplementation(() => sizes({ ...small, name: 'Small' }, medium, large))
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    expect(save).toHaveBeenCalledTimes(2)
  })

  test('keeps what was saved when an answer from before the save comes late', async () => {
    let arrive = () => {}
    save.mockImplementation(() => sizes({ ...small, name: 'Small' }, medium, large))
    await openSizes()
    type(1, 'Small')
    list.mockImplementation(() => new Promise((done) => (arrive = () => done(sizes(small, medium, large)))))
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    await vi.waitFor(() => expect(list).toHaveBeenCalledTimes(2))
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()

    act(() => arrive())
    await expect(screen.findByDisplayValue('S', undefined, { timeout: 200 })).rejects.toThrow()
    expect(names()).toEqual(['Small', 'M', 'L'])
  })

  test('takes back what was typed, and a size that was added', async () => {
    await openSizes()
    expect(button(t('Sizes.remove', { place: 3 }))).toBeNull()
    press(t('Sizes.add'))
    press(t('Sizes.remove', { place: 4 }))
    expect(names()).toEqual(['S', 'M', 'L'])
    expect(document.activeElement).toBe(button(t('Sizes.add')))

    type(1, 'Small')
    press(t('Form.discard'))
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
    expect(await screen.findByDisplayValue('S')).toBeDefined()
    expect(button(t('Form.discard'))).toBeNull()
    expect(save).not.toHaveBeenCalled()
  })

  test('says when the list could not be loaded, and asks again', async () => {
    list.mockImplementation(noAnswer)
    await open()
    expect(await screen.findByText(t('List.failed'))).toBeDefined()
    expect(button(t('Sizes.add'))).toBeNull()

    list.mockImplementation(() => sizes(small))
    press(t('List.tryAgain'))
    expect(await screen.findByDisplayValue('S')).toBeDefined()
    expect(screen.queryByText(t('List.failed'))).toBeNull()
  })
})
