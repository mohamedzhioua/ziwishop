import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type {
  AdminProduct,
  AdminProductList,
  AllCountrySettings,
  Bar,
  Category,
  CategoryList,
  Collection,
  CollectionList,
  ProblemDetails,
  SizeGuide,
  SizeGuideList,
  SizeList,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './BarPage'
import './CategoryPage'
import './CollectionPage'
import './ProductPage'
import './SettingsPage'
import './SizeGuidePage'
import './SizesPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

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
      variants: [
        {
          id: 'id-1',
          sizeId: 'id-s',
          code: 'KFT-S',
          prices: [
            { currency: 'TND', amount: 199_000 },
            { currency: 'EUR', amount: null },
            { currency: 'GBP', amount: 5200 },
          ],
          forSale: true,
        },
      ],
      pictures: [],
      model: null,
    },
  ],
  categories: [],
  collections: [],
  facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
  sizeGuideId: null,
  stock: [{ variantId: 'id-1', pieces: 5, promised: 0, lowLevel: 2 }],
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
})
const sizes = (version: number, name: string): SizeList => ({
  sizes: [
    { id: 'id-s', version, name, texts: [] },
    { id: 'id-m', version: 1, name: 'M', texts: [] },
  ],
})
const list: AdminProductList = { products: [], page: 1, size: 24, total: 0, mainLanguage: 'en' }
const category = (id: string, version: number, name: string): Category => ({
  id,
  version,
  parentId: null,
  address: id,
  texts: names(name),
})
const tree = (...categories: Category[]): CategoryList => ({ categories, mainLanguage: 'en' })
const collection = (id: string, version: number, name: string): Collection => ({
  id,
  version,
  address: id,
  texts: names(name),
})
const group = (...collections: Collection[]): CollectionList => ({ collections, mainLanguage: 'en' })
const guide = (id: string, version: number, name: string): SizeGuide => ({
  id,
  version,
  texts: names(name),
  measures: [{ id: 'id-chest', texts: names('Chest'), measurements: [{ sizeId: 'id-s', millimetres: 525 }] }],
})
const guides: SizeGuideList = { sizeGuides: [guide('id-knitwear', 1, 'Knitwear')], mainLanguage: 'en' }
const bar = (version: number, text: string): Bar => ({
  version,
  countries: [{ country: 'fr', texts: [{ language: 'en', text }] }],
  longest: 30,
  mainLanguage: 'en',
})

const settings: AllCountrySettings = {
  countries: [
    {
      country: 'tn',
      currency: 'TND',
      taxRate: 19,
      waysToPay: ['cash'],
      version: null,
      rule: null,
      noCheckout: ['no-delivery'],
    },
  ],
}

const stored: Record<string, object> = {
  '/api/admin/ziwi/bar': bar(1, 'Free returns'),
  '/api/admin/ziwi/sizes': sizes(1, 'S'),
  '/api/admin/ziwi/categories': tree(category('id-women', 1, 'Women'), category('id-girls', 1, 'Girls')),
  '/api/admin/ziwi/collections': group(collection('id-summer', 1, 'Summer'), collection('id-gifts', 1, 'Gifts')),
  '/api/admin/ziwi/countries': settings,
  '/api/admin/ziwi/facts': { fibres: [], countries: [] },
  '/api/admin/ziwi/size-guides': guides,
  '/api/admin/ziwi/products': list,
  '/api/admin/ziwi/products/id-kaftan': product('id-kaftan', 1, 'Kaftan'),
}
/** How somebody changes a form, what then stands there, and what the form asks before that is lost. */
const typing = { change: () => type('Typed'), shown: () => field().value, asks: 'Form.question' } as const
const sorting = {
  change: () => fireEvent.click(screen.getAllByText('↓')[0]!),
  shown: () => screen.getAllByRole('listitem').map(({ textContent }) => textContent),
  asks: 'Form.question',
} as const
/** The stock is the second form of its page, and an action. Its fields come once somebody has said what happened. */
const saying = {
  change: () => {
    chooseReason()
    type('Typed', stockField()!)
  },
  shown: () => stockField()?.value,
  asks: 'Form.questionAction',
} as const
/** The low levels are the third form of that page. */
const setting = {
  change: () => type('Typed', levelField()!),
  shown: () => levelField()?.value,
  asks: 'Form.questionLevels',
} as const
/** Each form of the admin, the page behind it, and what the API answers when it keeps what was typed there. */
const forms = [
  { ...typing, address: '/products/sizes', back: 'Menu.products', kept: sizes(2, 'Typed') },
  { ...typing, address: '/products/id-kaftan', back: 'Menu.products', kept: product('id-kaftan', 2, 'Typed') },
  { ...typing, address: '/products/new', back: 'Menu.products', kept: product('id-new', 1, 'Typed') },
  { ...typing, address: '/content/bar', back: 'Menu.content', kept: bar(2, 'Typed') },
  {
    ...sorting,
    address: '/content/categories',
    back: 'Menu.content',
    kept: tree(category('id-girls', 2, 'Girls'), category('id-women', 2, 'Women')),
  },
  {
    ...typing,
    address: '/content/categories/id-women',
    back: 'Categories.title',
    kept: category('id-women', 2, 'Typed'),
  },
  {
    ...typing,
    address: '/content/categories/new',
    back: 'Categories.title',
    kept: category('id-new', 1, 'Typed'),
  },
  {
    ...sorting,
    address: '/content/collections',
    back: 'Menu.content',
    kept: group(collection('id-gifts', 2, 'Gifts'), collection('id-summer', 2, 'Summer')),
  },
  {
    ...typing,
    address: '/content/collections/id-summer',
    back: 'Collections.title',
    kept: collection('id-summer', 2, 'Typed'),
  },
  {
    ...typing,
    address: '/content/collections/new',
    back: 'Collections.title',
    kept: collection('id-new', 1, 'Typed'),
  },
  {
    ...typing,
    address: '/content/size-guides/id-knitwear',
    back: 'SizeGuides.title',
    kept: guide('id-knitwear', 2, 'Typed'),
  },
  {
    ...typing,
    address: '/content/size-guides/new',
    back: 'SizeGuides.title',
    kept: guide('id-new', 1, 'Typed'),
  },
  {
    ...typing,
    address: '/settings',
    // It stands in the menu itself, so its only way back is there.
    back: 'Menu.customers',
    inMenu: true,
    asks: 'Settings.question',
    kept: { ...settings.countries[0]!, version: 1 },
  },
  {
    ...saying,
    address: '/products/id-kaftan#stock',
    back: 'Menu.products',
    kept: { lines: [{ variantId: 'id-1', pieces: 6, promised: 0, lowLevel: 2 }] },
  },
  {
    ...setting,
    address: '/products/id-kaftan#low-levels',
    back: 'Menu.products',
    kept: { lines: [{ variantId: 'id-1', pieces: 5, promised: 0, lowLevel: 7 }] },
  },
] as const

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
  // The router goes to the part that an address names, such as `#stock`.
  Element.prototype.scrollIntoView = vi.fn()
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
/** The one field of a part of the page. */
const fieldIn = (part: string) =>
  document.querySelector<HTMLInputElement>(`section[aria-labelledby="${part}"] input:not([type="radio"])`)
const stockField = () => fieldIn('stock')
const levelField = () => fieldIn('low-levels')
const type = (value: string, into: HTMLElement = field()) => fireEvent.change(into, { target: { value } })
const chooseReason = () => fireEvent.click(screen.getAllByRole('radio')[0]!)

/** Opens a form and waits until it is there. */
async function openForm(address: string, history = createMemoryHistory({ initialEntries: [`/ziwi${address}`] })) {
  const router = createAppRouter(history)
  render(<RouterProvider router={router} />)
  await vi.waitFor(() => expect(document.querySelector('form')).not.toBeNull())
  return router
}

describe.each(Object.keys(languages) as Language[])('before typed work is lost, in %s,', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const question = (asks: (typeof forms)[number]['asks'] = 'Form.question') =>
    screen.findByRole('alertdialog', { name: t(asks, { country: t('Country.tn') }) })
  const chooseOrders = () => fireEvent.click(screen.getByRole('link', { name: t('Menu.orders') }))
  beforeEach(() => rememberLanguage(language))

  test.each(forms)(
    '$address asks at a link and at the menu. Who stays has it still, who leaves goes on',
    async ({ address, back, change, shown, asks, ...form }) => {
      const router = await openForm(address)
      const before = shown()
      change()
      const changed = shown()
      expect(changed).not.toEqual(before)
      /** The way back, above the title of each form that is reached from another page. */
      const around = screen.getByRole('inMenu' in form ? 'navigation' : 'main')
      const goBack = () => fireEvent.click(within(around).getByRole('link', { name: t(back) }))
      for (const goAway of [goBack, chooseOrders]) {
        goAway()
        const answers = within(await question(asks)).getAllByRole('button')
        expect(answers.map(({ textContent }) => textContent)).toEqual([t('Form.stay'), t('Form.leave')])

        press(t('Form.stay'))
        await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
        expect(router.state.location.href).toBe(address)
        expect(shown()).toEqual(changed)
      }

      goBack()
      await question(asks)
      press(t('Form.leave'))
      await title(t(back))
    },
  )

  test.each<[string, () => void | Promise<unknown>]>([
    ['nothing was typed', () => {}],
    ['only what happened was chosen', chooseReason],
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
      'a price was changed and typed back, in fewer signs than the page had written',
      () => {
        const price = screen.getByRole('textbox', { name: `${t('Variants.price', { currency: 'TND' })} S` })
        for (const typed of ['189', '199']) type(typed, price)
      },
    ],
    [
      'a low level was changed and typed back, on a keyboard with Arabic digits',
      () => {
        for (const typed of ['٣', '٢']) type(typed, levelField()!)
      },
    ],
    [
      'a size was ticked and unticked again, and the prices that came with it went too',
      () => {
        for (const checked of [true, false]) {
          fireEvent.click(screen.getByRole('checkbox', { name: 'M' }))
          expect(screen.queryAllByDisplayValue(/^199[.,]000$/)).toHaveLength(checked ? 2 : 1)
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

  test('asks for a size that was only ticked. Its prices came by themselves, but somebody ticked it', async () => {
    await openForm('/products/id-kaftan')
    fireEvent.click(screen.getByRole('checkbox', { name: 'M' }))
    chooseOrders()
    await question()
  })

  test('asks for a text that is no price, also where there was none before', async () => {
    await openForm('/products/id-kaftan')
    type('1.250', screen.getByRole('textbox', { name: `${t('Variants.price', { currency: 'EUR' })} S` }))
    chooseOrders()
    await question()
  })

  test('asks nobody where a measure was changed and typed back, and asks for one that is no number', async () => {
    await openForm('/content/size-guides/id-knitwear')
    const chest = screen.getByRole('textbox', { name: 'S Chest' })
    for (const typed of ['53', '52.5']) type(typed, chest)
    chooseOrders()
    await title(t('Menu.orders'))
    expect(showModal).not.toHaveBeenCalled()

    cleanup()
    await openForm('/content/size-guides/id-knitwear')
    type('52.55', screen.getByRole('textbox', { name: 'S Chest' }))
    chooseOrders()
    await question()
  })

  test('opens the page of a new product after its first save, and asks nothing', async () => {
    const { address, kept } = forms[2]
    save.mockImplementation(() => Promise.resolve(Response.json(kept)))
    stored['/api/admin/ziwi/products/id-new'] = kept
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
    fireEvent.change(screen.getByRole('combobox', { name: t('Shell.language') }), { target: { value: other } })
    await expect(screen.findByRole('alertdialog', undefined, { timeout: 200 })).rejects.toThrow()
    expect(field().value).toBe('Typed')

    const { Form, Menu } = languages[other].texts
    fireEvent.click(screen.getByRole('link', { name: Menu.orders }))
    await screen.findByRole('alertdialog', { name: Form.question })
  })

  test.each(forms)('$address waits for a save on its way, and goes on once it is kept', async (form) => {
    const arrive = answerLater(form.kept)
    await openForm(form.address)
    form.change()
    press(t('Form.save'))
    await screen.findByText(t('Form.saving'))
    chooseOrders()
    await expect(screen.findByRole('heading', { level: 1, name: t('Menu.orders') }, { timeout: 200 })).rejects.toThrow()
    await arrive()
    // Also a new product: the page that somebody chose, not its own one.
    await title(t('Menu.orders'))
    expect(showModal).not.toHaveBeenCalled()
  })

  test.each([
    ['the stock', saying],
    ['the low levels', setting],
  ])('asks for each of two forms of one page, in its own words: the product and %s', async (_, other) => {
    await openForm('/products/id-kaftan')
    typing.change()
    other.change()
    chooseOrders()
    await question()
    press(t('Form.leave'))
    await question(other.asks)
    press(t('Form.leave'))
    await title(t('Menu.orders'))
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

test.each(forms)('$address sends one save when "Save" is pressed twice at once', async ({ address, kept, change }) => {
  const { Form } = languages.en.texts
  const arrive = answerLater(kept)
  rememberLanguage('en')
  await openForm(address)
  change()
  const button = screen.getByRole('button', { name: Form.save })
  // Both in one moment: the page is not drawn again between them, and the button still stands there.
  act(() => {
    button.click()
    button.click()
  })
  await screen.findByText(Form.saving)
  await arrive()
  await vi.waitFor(() => expect(screen.queryByText(Form.saving)).toBeNull())
  expect(save).toHaveBeenCalledTimes(1)
})

test('the browser asks at a new load and when the tab is closed, only while something is not saved', async () => {
  const { Form, Shell } = languages.en.texts
  /** Both begin with this event. When a page objects to it, the browser asks in its own words. */
  const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  const arrive = answerLater(sizes(2, 'Typed'))
  rememberLanguage('en')
  // The history of the browser itself: the other one has no window that could be closed.
  window.history.replaceState(null, '', '/ziwi/products/sizes')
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
