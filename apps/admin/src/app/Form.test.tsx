import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProduct, AdminProductList, ProblemDetails, SizeList } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

// The question before typed work is lost. What each form saves, and what it says then, stands in the tests of its page.

const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
const product = (id: string, version: number, name: string): AdminProduct => ({
  id,
  version,
  state: 'in-shop',
  texts: names(name).map((text) => ({ ...text, description: null })),
  colours: [
    {
      id: 'id-navy',
      missing: ['size-for-sale'],
      texts: names('Navy'),
      variants: [{ id: 'id-1', sizeId: 'id-s', code: 'KFT-S', price: null, forSale: true }],
    },
  ],
  currency: 'EUR',
  mainLanguage: 'en',
})
const sizes = (version: number, name: string): SizeList => ({ sizes: [{ id: 'id-s', version, name }] })
const list: AdminProductList = { products: [], page: 1, size: 24, total: 0, mainLanguage: 'en' }

const stored: Record<string, object> = {
  '/api/admin/sizes': sizes(1, 'S'),
  '/api/admin/products': list,
  '/api/admin/products/id-kaftan': product('id-kaftan', 1, 'Kaftan'),
}
/** Each form of the admin, and what the API answers when it keeps what was typed there. */
const forms = [
  { address: '/products/sizes', kept: sizes(2, 'Typed') },
  { address: '/products/id-kaftan', kept: product('id-kaftan', 2, 'Typed') },
  { address: '/products/new', kept: product('id-new', 1, 'Typed') },
]

const save = vi.fn<() => Promise<Response>>()
// jsdom knows the element and neither of its functions. Where the keyboard is, only a real browser shows (step-2.test.mjs).
const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.open = true
})
function close(this: HTMLDialogElement, answer = '') {
  this.open = false
  this.returnValue = answer
  this.dispatchEvent(new Event('close'))
}

beforeEach(() => {
  Object.assign(HTMLDialogElement.prototype, { showModal, close })
  vi.stubGlobal('fetch', ({ method, url }: Request) =>
    method === 'GET' ? Promise.resolve(Response.json(stored[new URL(url).pathname])) : save(),
  )
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  save.mockReset()
  showModal.mockClear()
  vi.unstubAllGlobals()
})

/** Lets a save wait. It gets this answer when the function that comes back is called. */
function answerLater(answer: object, status = 200) {
  let arrive = () => {}
  save.mockImplementation(() => new Promise((done) => (arrive = () => done(Response.json(answer, { status })))))
  return async () => {
    await vi.waitFor(() => expect(save).toHaveBeenCalled())
    act(arrive)
  }
}

const field = () => screen.getAllByRole<HTMLInputElement>('textbox')[0]!
const type = (value: string, into: HTMLElement = field()) => fireEvent.change(into, { target: { value } })

/** Opens a form and waits until somebody can type there. */
async function openForm(address: string, history = createMemoryHistory({ initialEntries: [address] })) {
  const router = createAppRouter(history)
  render(<RouterProvider router={router} />)
  await screen.findAllByRole('textbox')
  return router
}

describe.each(Object.keys(languages) as Language[])('before typed work is lost, in %s,', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const question = () => screen.findByRole('alertdialog', { name: t('Form.question') })
  /** The way back to the list, above the title of each form. */
  const goBackToList = () =>
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
  const chooseOrders = () => fireEvent.click(screen.getByRole('link', { name: t('Menu.orders') }))
  beforeEach(() => rememberLanguage(language))

  test.each(forms)(
    '$address asks at a link and at the menu. Who stays has it still, who leaves goes on',
    async (form) => {
      const router = await openForm(form.address)
      type('Typed')
      for (const goAway of [goBackToList, chooseOrders]) {
        goAway()
        const answers = within(await question()).getAllByRole('button')
        expect(answers.map(({ textContent }) => textContent)).toEqual([t('Form.stay'), t('Form.leave')])

        press(t('Form.stay'))
        await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
        expect(router.state.location.pathname).toBe(form.address)
        expect(field().value).toBe('Typed')
      }

      goBackToList()
      await question()
      press(t('Form.leave'))
      await title(t('Menu.products'))
    },
  )

  test.each<[string, () => void | Promise<unknown>]>([
    ['nothing was typed', () => {}],
    [
      'what was typed was taken away again',
      () => {
        const description = screen.getByRole('group', { name: t('Product.description') }).querySelector('textarea')!
        const price = screen.getByRole('textbox', { name: `${t('Variants.price', { currency: 'EUR' })} S` })
        for (const empty of [description, price]) {
          type('Typed', empty)
          type('', empty)
        }
      },
    ],
    [
      'what was typed was taken away again, and the product was hidden meanwhile',
      async () => {
        const hidden: AdminProduct = { ...product('id-kaftan', 1, 'Kaftan'), state: 'hidden' }
        save.mockImplementation(() => Promise.resolve(Response.json(hidden)))
        type('Typed')
        press(t('InShop.hide'))
        await screen.findByText(t('InShop.hidden'))
        type('Kaftan')
      },
    ],
    [
      'it was saved',
      async () => {
        save.mockImplementation(() => Promise.resolve(Response.json(product('id-kaftan', 2, 'Typed'))))
        type('Typed')
        press(t('Form.save'))
        await screen.findByText(t('Form.saved'))
      },
    ],
    [
      'the changes were discarded',
      async () => {
        type('Typed')
        press(t('Form.discard'))
        await screen.findAllByRole('textbox')
      },
    ],
  ])('asks nobody who loses nothing: %s', async (_, before) => {
    await openForm('/products/id-kaftan')
    await before()
    chooseOrders()
    await title(t('Menu.orders'))
    expect(showModal).not.toHaveBeenCalled()
  })

  test('opens the page of a new product after its first save, and asks nothing', async () => {
    const { address, kept } = forms[2]!
    save.mockImplementation(() => Promise.resolve(Response.json(kept)))
    stored['/api/admin/products/id-new'] = kept
    const router = await openForm(address)
    type('Typed')
    press(t('Form.save'))
    await title('Typed')
    expect(router.state.location.pathname).toBe('/products/id-new')
    expect(showModal).not.toHaveBeenCalled()
  })

  test('asks nothing at a link that opens a new tab, or when only the language changes: what was typed stays', async () => {
    await openForm('/products/id-kaftan')
    type('Typed')
    fireEvent.click(screen.getByRole('link', { name: t('Variants.list') }))
    const other = language === 'fr' ? 'ar' : 'fr'
    fireEvent.change(screen.getByRole('combobox'), { target: { value: other } })
    await expect(screen.findByRole('alertdialog', undefined, { timeout: 200 })).rejects.toThrow()
    expect(field().value).toBe('Typed')

    const { Form, Menu } = languages[other].texts
    fireEvent.click(screen.getByRole('link', { name: Menu.orders }))
    await screen.findByRole('alertdialog', { name: Form.question })
  })

  test.each(forms)('$address waits for a save on its way, and goes on once it is kept', async ({ address, kept }) => {
    const arrive = answerLater(kept)
    await openForm(address)
    type('Typed')
    press(t('Form.save'))
    await screen.findByText(t('Form.saving'))
    chooseOrders()
    await expect(screen.findByText(t('Page.planned', { step: 3 }), undefined, { timeout: 200 })).rejects.toThrow()
    await arrive()
    // Also a new product: the page that somebody chose, not its own one.
    await title(t('Menu.orders'))
    expect(showModal).not.toHaveBeenCalled()
  })

  test('asks when the save it waited for is refused', async () => {
    const fields = [{ field: '/sizes/0/name', code: 'taken' as const }]
    const problem: ProblemDetails = { type: '/problems/refused', title: '', status: 409, detail: '', fields }
    const refuse = answerLater(problem, problem.status)
    await openForm('/products/sizes')
    type('Typed')
    press(t('Form.save'))
    chooseOrders()
    await refuse()
    await question()
    expect(screen.getByText(t('Form.refused'))).toBeDefined()

    press(t('Form.stay'))
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect([field().value, field().ariaInvalid]).toEqual(['Typed', 'true'])
  })
})

test('the browser asks at a new load and when the tab is closed, only while something is not saved', async () => {
  const { Form, Shell } = languages.en.texts
  /** Both begin with this event. When a page objects to it, the browser asks in its own words. */
  const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  const arrive = answerLater(sizes(2, 'Typed'))
  rememberLanguage('en')
  // The history of the browser itself: the other one has no window that could be closed.
  window.history.replaceState(null, '', '/products/sizes')
  const router = await openForm('/products/sizes', createBrowserHistory())
  try {
    expect(browserAsks()).toBe(false)
    type('Typed')
    expect(browserAsks()).toBe(true)

    // "Skip to the page" changes the address too, and leaves nothing.
    fireEvent.click(screen.getByRole('link', { name: Shell.skip }))
    await vi.waitFor(() => expect(router.state.location.hash).toBe('content'))
    expect(showModal).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: Form.save }))
    await screen.findByText(Form.saving)
    // Nobody knows yet whether it is kept.
    expect(browserAsks()).toBe(true)
    await arrive()
    await screen.findByText(Form.saved)
    expect(browserAsks()).toBe(false)
  } finally {
    router.history.destroy()
  }
})
