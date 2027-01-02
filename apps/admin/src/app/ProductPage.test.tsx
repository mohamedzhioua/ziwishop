import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type {
  AdminProduct,
  AdminProductList,
  CategoryList,
  Collection,
  ProblemDetails,
  SizeGuideList,
  SizeList,
  WrongField,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './ProductPage'
import './ProductsPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

type Text = AdminProduct['texts'][number]
type Kind = 'name' | 'description'

const list = vi.fn<() => Promise<Response>>()
const read = vi.fn<(id: string) => Promise<Response>>()
const readSizes = vi.fn<() => Promise<Response>>()
const save = vi.fn<(route: string, sent: unknown) => Promise<Response>>()

/** All three languages, in the order of the API. What is not given is missing. */
const texts = (given: Partial<Record<Language, Partial<Text>>>): Text[] =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: null, description: null, ...given[language] }))

/** The names of a colour, in the same way. */
const names = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: given[language] ?? null }))

/** Colours as the API answers them: with what the shop still needs of each. Pictures stand in ProductPictures.test.tsx. */
const answered = (
  ...colours: Omit<AdminProduct['colours'][number], 'missing' | 'pictures'>[]
): AdminProduct['colours'] =>
  colours.map((colour) => ({
    ...colour,
    missing: colour.variants.length > 0 ? [] : ['size-for-sale'],
    pictures: [],
  }))

// What staff do with the categories and the collections has its own tests. Here every save sends along those that are there.
const women = { id: 'id-women', version: 1, parentId: null, address: 'women', texts: names({ en: 'Women' }) }
const tree: CategoryList = { categories: [women], mainLanguage: 'en' }
const categories = [women.id]
const summer: Collection = { id: 'id-summer', version: 1, address: 'summer', texts: names({ en: 'Summer' }) }
const collections = [summer.id]

const navy = { id: 'id-navy', texts: names({ ar: 'كحلي', en: 'Navy' }), variants: [], pictures: [], model: null }
const sand = { id: 'id-sand', texts: names({ en: 'Sand' }), variants: [], pictures: [], model: null }
const care = (['ar', 'fr', 'en'] as const).map((language) => ({ language, text: null }))
/** Nobody has said anything yet. What the page does with facts stands in ProductFacts.test.tsx. */
const facts: AdminProduct['facts'] = { fit: null, fabric: [], lining: [], care, origin: null }
const kaftan: AdminProduct = {
  id: 'id-kaftan',
  version: 4,
  state: 'not-shown',
  texts: texts({ ar: { name: 'قفطان' }, en: { name: 'Kaftan', description: 'Cotton.' } }),
  colours: answered(navy, sand),
  categories,
  collections,
  facts,
  sizeGuideId: null,
  // How the stock is shown and changed stands in ProductStock.test.tsx.
  stock: [],
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}
const coat: AdminProduct = { ...kaftan, id: 'id-coat', version: 1, texts: texts({ en: { name: 'Coat' } }), colours: [] }

const small = { id: 'id-s', version: 1, name: 'S', texts: [] }
const medium = { id: 'id-m', version: 1, name: 'M', texts: [] }
const large = { id: 'id-l', version: 1, name: 'L', texts: [] }

const answer = (product: AdminProduct) => Promise.resolve(Response.json(product))
const answerSizes = (...sizes: SizeList['sizes']) => Promise.resolve(Response.json({ sizes } satisfies SizeList))
const answerList = (...products: AdminProduct[]) =>
  Promise.resolve(
    Response.json({
      products: products.map(({ id, state, texts }) => ({ id, state, texts, colours: [] })),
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
  readSizes.mockImplementation(() => answerSizes(small, medium, large))
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return readSizes()
    if (pathname === '/api/admin/ziwi/categories') return Response.json(tree)
    if (pathname === '/api/admin/ziwi/collections') return Response.json({ collections: [summer], mainLanguage: 'en' })
    if (pathname === '/api/admin/ziwi/facts') return Response.json({ fibres: [], countries: [] })
    if (pathname === '/api/admin/ziwi/size-guides') {
      return Response.json({ sizeGuides: [], mainLanguage: 'en' } satisfies SizeGuideList)
    }
    const route = pathname.replace('/api/admin/ziwi/products', '')
    if (request.method !== 'GET') {
      const sent = await request.text()
      return save(`${request.method} ${route}`, sent && JSON.parse(sent))
    }
    return route ? read(route.slice(1)) : list()
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  list.mockReset()
  read.mockReset()
  readSizes.mockReset()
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
  /** The search below reads every kind of space as a plain one. French has another one before ":". */
  const plain = (text: string) => text.replaceAll('\u00a0', ' ')
  const kaftanName = { ar: 'قفطان', fr: 'Kaftan', en: 'Kaftan' }[reader]

  function open(address: string) {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    return router
  }
  /** The title is there before the form: that waits for what staff choose from as well. */
  const form = () => screen.findByRole('group', { name: t('Product.name') })
  async function openKaftan() {
    const router = open('/products/id-kaftan')
    await form()
    return router
  }

  test('opens from the list, which says in which languages a text is missing, and marks each missing one', async () => {
    open('/products')
    const link = await screen.findByRole('link', { name: kaftanName })
    const row = link.closest('tr')!
    const word = t('ProductState.not-shown')
    expect(row.textContent).toBe(`${kaftanName}${word}${t('Products.missingTexts')}العربيةFrançais`)
    expect(within(row).getByText('العربية').lang).toBe('ar')

    fireEvent.click(link)
    await title(kaftanName)
    await form()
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
    // Its colours come on its own page.
    expect(button(t('Colours.add'))).toBeNull()
    type('name', 'en', 'Scarf')
    press(t('Form.save'))

    const opened = await title('Scarf')
    await form()
    expect(save.mock.calls).toEqual([['POST ', { texts: scarf.texts }]])
    expect(router.state.location.pathname).toBe('/products/id-scarf')
    await vi.waitFor(() => expect(document.activeElement).toBe(opened))
    expect(missing('name')).toEqual(['ar', 'fr'])
    expect(missing('description')).toEqual(['en', 'ar', 'fr'])
    expect(button(t('Form.save'))).toBeNull()

    // It is a known product from now on.
    type('name', 'fr', 'Écharpe')
    press(t('Form.save'))
    const sent = {
      version: 1,
      texts: texts({ fr: { name: 'Écharpe' }, en: { name: 'Scarf' } }),
      colours: [],
      categories,
      collections,
      facts,
      sizeGuideId: null,
    }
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
    const sent = {
      version: 4,
      texts: texts(mine),
      colours: [navy, sand],
      categories,
      collections,
      facts,
      sizeGuideId: null,
    }
    expect(save.mock.calls).toEqual([['PUT /id-kaftan', sent]])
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

  test('says only the reason in the line when the keyboard is in the wrong field already, not its other notes', async () => {
    save.mockImplementation(() => problem(400, [{ field: '/texts/2/name', code: 'missing' }]))
    await openKaftan()
    type('name', 'en', '')
    field('name', 'en').focus()
    fireEvent.submit(field('name', 'en'))

    const line = await screen.findByText(t('Form.refused'))
    expect(line.textContent).toBe(`${t('Form.refused')} ${t('FieldCode.missing')}`)
  })

  describe('in the shop, or not,', () => {
    const panel = () => within(screen.getByRole('region', { name: t('InShop.title') }))
    const word = (state: AdminProduct['state']) => panel().queryByText(t(`ProductState.${state}`))

    test.each(['not-shown', 'in-shop', 'hidden'] as const)(
      'says which word holds for one that is %s, and offers what can be done then',
      async (state) => {
        read.mockImplementation(() => answer({ ...kaftan, state }))
        await openKaftan()
        expect(word(state)).not.toBeNull()
        const action = t(state === 'in-shop' ? 'InShop.hide' : 'InShop.show')
        expect(
          panel()
            .getAllByRole('button')
            .map(({ textContent }) => textContent),
        ).toEqual([action])
        // An address is made once, so this is said before the first time and never again.
        expect(panel().queryByText(plain(t('InShop.first'))) !== null).toBe(state === 'not-shown')
        // No colour has a size: nobody may believe that buyers see it.
        expect(panel().queryByText(t('ProductState.nothingToShow')) !== null).toBe(state === 'in-shop')
      },
    )

    test('shows it and hides it, each at one press, and leaves alone what is typed: this page can still save it', async () => {
      save.mockImplementation((route) => answer({ ...kaftan, state: route.endsWith('/show') ? 'in-shop' : 'hidden' }))
      await openKaftan()
      press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.shown'))).toBeDefined()
      expect(word('in-shop')).not.toBeNull()

      type('name', 'fr', 'Caftan')
      press(t('InShop.hide'))
      expect(await screen.findByText(t('InShop.hidden'))).toBeDefined()
      expect(word('hidden')).not.toBeNull()
      expect(values('name')).toEqual({ ar: 'قفطان', fr: 'Caftan', en: 'Kaftan' })

      press(t('Form.save'))
      await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(3))
      const typed = {
        ar: { name: 'قفطان' },
        fr: { name: 'Caftan' },
        en: { name: 'Kaftan', description: 'Cotton.' },
      }
      expect(save.mock.calls).toEqual([
        // The addresses are made of the names of this version. "Hide" makes nothing that lasts.
        ['PUT /id-kaftan/show', { version: 4 }],
        ['PUT /id-kaftan/hide', ''],
        [
          'PUT /id-kaftan',
          { version: 4, texts: texts(typed), colours: [navy, sand], categories, collections, facts, sizeGuideId: null },
        ],
      ])
    })

    test('cannot be shown while something typed is not saved, and says what comes first', async () => {
      await openKaftan()
      type('name', 'fr', 'Caftan')
      expect(button(t('InShop.show'))).toBeNull()
      expect(panel().getByText(t('InShop.unsaved'))).toBeDefined()

      type('name', 'fr', '')
      expect(button(t('InShop.show'))).not.toBeNull()
      expect(panel().queryByText(t('InShop.unsaved'))).toBeNull()
    })

    test('says what is missing when the API refuses to show it, until it is saved again', async () => {
      save.mockImplementation(() =>
        problem(409, [
          { field: '/texts/2/name', code: 'missing' },
          { field: '/colours/1/texts/2/name', code: 'missing' },
          { field: '/colours', code: 'missing' },
        ]),
      )
      await openKaftan()
      press(t('InShop.show'))
      expect(await screen.findByText(plain(t('InShop.needsColour')))).toBeDefined()
      expect(screen.getByText(plain(t('InShop.needsNames')))).toBeDefined()
      expect(screen.queryByText(t('InShop.notCertain'))).toBeNull()
      expect(word('not-shown')).not.toBeNull()

      save.mockImplementation(() => answer({ ...kaftan, version: 5 }))
      type('name', 'fr', 'Caftan')
      expect(screen.getByText(plain(t('InShop.needsColour')))).toBeDefined()
      press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      expect(screen.queryByText(plain(t('InShop.needsColour')))).toBeNull()
      expect(screen.queryByText(plain(t('InShop.needsNames')))).toBeNull()
    })

    const changed = () => problem(409, [{ field: '/version', code: 'changed' }])

    test('is not shown when somebody else saved meanwhile. It says so and opens the new version, never over typed work', async () => {
      save.mockImplementation(changed)
      await openKaftan()
      press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.changed'))).toBeDefined()
      expect(screen.queryByText(t('InShop.notCertain'))).toBeNull()
      expect(word('not-shown')).not.toBeNull()
      // It would be refused again.
      expect(button(t('InShop.show'))).toBeNull()

      type('name', 'fr', 'Caftan')
      expect(button(t('InShop.openNew'))).toBeNull()
      type('name', 'fr', '')

      const theirs: AdminProduct = {
        ...kaftan,
        version: 5,
        texts: texts({ ar: { name: 'قفطان طويل' }, fr: { name: 'Caftan long' }, en: { name: 'Long kaftan' } }),
      }
      read.mockImplementation(() => answer(theirs))
      press(t('InShop.openNew'))
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
      await title({ ar: 'قفطان طويل', fr: 'Caftan long', en: 'Long kaftan' }[reader])
      expect(values('name')).toEqual({ ar: 'قفطان طويل', fr: 'Caftan long', en: 'Long kaftan' })
      expect(screen.queryByText(t('InShop.changed'))).toBeNull()

      save.mockImplementation(() => answer({ ...theirs, state: 'in-shop' }))
      press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.shown'))).toBeDefined()
      expect(save.mock.calls).toEqual([
        ['PUT /id-kaftan/show', { version: 4 }],
        ['PUT /id-kaftan/show', { version: 5 }],
      ])
    })

    test.each([
      ['no answer comes', 'show', noAnswer],
      // "Hide" names no version. So this only says that the API tried three times.
      ['the API gave up', 'hide', changed],
    ] as const)('says that it is not certain when %s, and can be pressed again', async (_, action, says) => {
      const [before, after] = action === 'show' ? (['not-shown', 'in-shop'] as const) : (['in-shop', 'hidden'] as const)
      read.mockImplementation(() => answer({ ...kaftan, state: before }))
      save.mockImplementation(says)
      await openKaftan()
      press(t(`InShop.${action}`))
      expect(await screen.findByText(t('InShop.notCertain'))).toBeDefined()
      expect(word(before)).not.toBeNull()

      save.mockImplementation(() => answer({ ...kaftan, state: after }))
      press(t(`InShop.${action}`))
      expect(await screen.findByText(t(action === 'show' ? 'InShop.shown' : 'InShop.hidden'))).toBeDefined()
      expect(screen.queryByText(t('InShop.notCertain'))).toBeNull()
    })

    test('is not shown while somebody else is saving it. It says so, and can be pressed again', async () => {
      save.mockResolvedValueOnce(Response.json({ type: '/problems/being-saved', status: 503 }, { status: 503 }))
      await openKaftan()
      press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.beingSaved'))).toBeDefined()
      expect(screen.queryByText(t('InShop.notCertain'))).toBeNull()

      save.mockImplementation(() => answer({ ...kaftan, state: 'in-shop' }))
      press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.shown'))).toBeDefined()
      expect(screen.queryByText(t('InShop.beingSaved'))).toBeNull()
    })

    test('does nothing at the second click of a double click: the other button stands there by then', async () => {
      save.mockImplementation(() => answer({ ...kaftan, state: 'in-shop' }))
      await openKaftan()
      fireEvent.click(button(t('InShop.show'))!, { detail: 1 })
      expect(await screen.findByText(t('InShop.shown'))).toBeDefined()
      fireEvent.click(button(t('InShop.hide'))!, { detail: 2 })
      // A question leaves a moment after the press.
      await expect(vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2), 200)).rejects.toThrow()
      expect(word('in-shop')).not.toBeNull()
    })

    test('waits for a save that is on its way, so the answer that comes last is the newest', async () => {
      const shown: AdminProduct = { ...kaftan, state: 'in-shop' }
      let arrive = () => {}
      read.mockImplementation(() => answer(shown))
      save.mockImplementationOnce(
        () => new Promise((done) => (arrive = () => done(Response.json({ ...shown, version: 5 })))),
      )
      save.mockImplementationOnce(() => answer({ ...shown, version: 5, state: 'hidden' }))
      await openKaftan()
      type('name', 'fr', 'Caftan')
      press(t('Form.save'))
      press(t('InShop.hide'))
      await expect(vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2), 200)).rejects.toThrow()

      act(() => arrive())
      expect(await screen.findByText(t('InShop.hidden'))).toBeDefined()
      expect(save.mock.calls.map(([route]) => route)).toEqual(['PUT /id-kaftan', 'PUT /id-kaftan/hide'])
    })

    test('makes the list forget the word that held before', async () => {
      save.mockImplementation(() => answer({ ...kaftan, state: 'in-shop' }))
      open('/products')
      fireEvent.click(await screen.findByRole('link', { name: kaftanName }))
      await title(kaftanName)
      await form()
      press(t('InShop.show'))
      expect(await screen.findByText(t('InShop.shown'))).toBeDefined()

      list.mockImplementation(() => new Promise(() => {}))
      fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
      await title(t('Menu.products'))
      expect(screen.queryByRole('table')).toBeNull()
    })
  })

  describe('with its colours', () => {
    const colour = (place: number) => screen.getByRole('group', { name: t('Colours.colour', { place }) })
    /** The names of one colour, in the order in which they stand there. */
    const namesOf = (place: number) =>
      within(colour(place))
        .getAllByRole<HTMLInputElement>('textbox')
        .filter(({ lang }) => lang)
    const nameOf = (place: number, language: Language, description?: string) =>
      within(colour(place)).getByRole<HTMLInputElement>('textbox', { name: languages[language].name, description })
    const typeName = (place: number, language: Language, value: string) =>
      fireEvent.change(nameOf(place, language), { target: { value } })
    /** The names in the main language, from the first colour to the last. */
    const order = () =>
      within(screen.getByRole('group', { name: t('Colours.title') }))
        .queryAllByRole('listitem')
        .map((one) => within(one).getAllByRole<HTMLInputElement>('textbox')[0]!.value)

    test('shows the names of each in three languages, the main one first, and marks what is missing', async () => {
      await openKaftan()
      expect(order()).toEqual(['Navy', 'Sand'])
      expect(namesOf(1).map(({ lang, dir, value }) => [lang, dir, value])).toEqual([
        ['en', 'ltr', 'Navy'],
        ['ar', 'rtl', 'كحلي'],
        ['fr', 'ltr', ''],
      ])
      expect(nameOf(1, 'fr', t('Product.missing'))).toBeDefined()
      expect(nameOf(1, 'en', t('Product.mainLanguage'))).toBeDefined()
    })

    test('sends them with the one save, in their order, and a new one without an id', async () => {
      const dark = { ...navy, texts: names({ ar: 'كحلي', fr: 'Bleu marine', en: 'Navy' }) }
      const black = { texts: names({ en: 'Black' }), variants: [], model: null }
      save.mockImplementation(() =>
        answer({ ...kaftan, version: 5, colours: answered(dark, { ...black, id: 'id-black' }, sand) }),
      )
      await openKaftan()
      typeName(1, 'fr', 'Bleu marine')
      press(t('Colours.add'))
      expect(document.activeElement).toBe(nameOf(3, 'en'))
      // Nobody has typed yet, so it does not complain.
      expect(within(colour(3)).queryByText(t('Product.missing'))).toBeNull()
      typeName(3, 'en', 'Black')

      press(t('Colours.up', { place: 3 }))
      expect(order()).toEqual(['Navy', 'Black', 'Sand'])
      // The keyboard goes with the colour.
      expect(document.activeElement).toBe(button(t('Colours.up', { place: 2 })))

      press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const sent = {
        version: 4,
        texts: kaftan.texts,
        colours: [dark, black, sand],
        categories,
        collections,
        facts,
        sizeGuideId: null,
      }
      expect(save.mock.calls).toEqual([['PUT /id-kaftan', sent]])
      expect(order()).toEqual(['Navy', 'Black', 'Sand'])
      expect(within(colour(2)).getAllByText(t('Product.missing'))).toHaveLength(2)
    })

    test('puts each reason beside its field. It goes along when the colour moves, and goes when the text changes', async () => {
      save.mockImplementation(() =>
        problem(400, [
          { field: '/colours/1/texts/0/name', code: 'not-valid' },
          { field: '/colours/2/texts/2/name', code: 'missing' },
        ]),
      )
      await openKaftan()
      typeName(2, 'ar', '…')
      press(t('Colours.add'))
      press(t('Form.save'))
      expect(await screen.findByText(t('Form.refused'))).toBeDefined()
      const missingName = `${t('Product.mainLanguage')} ${t('FieldCode.missing')}`
      expect(document.activeElement).toBe(nameOf(2, 'ar', t('Form.notAName')))
      expect(nameOf(3, 'en', missingName).ariaInvalid).toBe('true')
      expect(screen.getAllByRole<HTMLInputElement>('textbox').filter((one) => one.ariaInvalid === 'true')).toHaveLength(
        2,
      )

      press(t('Colours.up', { place: 3 }))
      press(t('Colours.up', { place: 2 }))
      expect(order()).toEqual(['', 'Navy', 'Sand'])
      expect(nameOf(1, 'en', missingName)).toBeDefined()
      expect(nameOf(3, 'ar', t('Form.notAName'))).toBeDefined()

      // Another text of the same colour is not the wrong one.
      typeName(3, 'en', 'Beige')
      expect(nameOf(3, 'ar', t('Form.notAName'))).toBeDefined()
      typeName(3, 'ar', 'رملي')
      expect(screen.queryByText(t('Form.notAName'))).toBeNull()
      expect(nameOf(1, 'en', missingName)).toBeDefined()
    })

    test('says at each colour that is saved why the shop cannot show it', async () => {
      const [first, second] = kaftan.colours
      const colours: AdminProduct['colours'] = [
        { ...first!, missing: [] },
        { ...second!, missing: ['size-for-sale', 'picture'] },
      ]
      read.mockImplementation(() => answer({ ...kaftan, state: 'in-shop', colours }))
      await openKaftan()
      press(t('Colours.add'))
      for (const need of ['size-for-sale', 'picture'] as const) {
        const reasons = [1, 2, 3].map((place) => within(colour(place)).queryByText(plain(t(`ColourNeed.${need}`))))
        expect(reasons.map((reason) => reason !== null)).toEqual([false, true, false])
      }
      // It shows the first one.
      expect(screen.queryByText(t('ProductState.nothingToShow'))).toBeNull()
    })

    test('takes one that is not saved off the page again, and never one that is saved', async () => {
      await openKaftan()
      press(t('Colours.add'))
      typeName(3, 'en', 'Black')
      press(t('Colours.up', { place: 3 }))
      for (const place of [1, 3]) expect(button(t('Colours.remove', { place }))).toBeNull()

      press(t('Colours.remove', { place: 2 }))
      expect(order()).toEqual(['Navy', 'Sand'])
      expect(document.activeElement).toBe(button(t('Colours.add')))
    })

    test('keeps what was typed when a save is refused because the colours are not the same any more', async () => {
      save.mockImplementation(() => problem(409, [{ field: '/colours', code: 'changed' }]))
      await openKaftan()
      typeName(2, 'en', 'Beige')
      press(t('Form.save'))
      expect(await screen.findByText(t('Form.changed'))).toBeDefined()
      expect(order()).toEqual(['Navy', 'Beige'])
      expect(button(t('Form.openNew'))).not.toBeNull()
    })

    describe('and the sizes of each', () => {
      type Currency = AdminProduct['currencies'][number]
      /** One price in dinars, one in euros and one in pounds, each in its smallest coin: a dinar has 1,000 of them. */
      const prices = (...amounts: [TND: number | null, EUR: number | null, GBP: number | null]) =>
        kaftan.currencies.map((currency, at) => ({ currency, amount: amounts[at] ?? null }))
      const usual = prices(199_000, 5990, 5200)
      const inSmall = { id: 'id-1', sizeId: 'id-s', code: 'KFT-NAVY-S', prices: usual, forSale: true }
      const navyInSmall = { ...navy, variants: [inSmall] }
      const sized: AdminProduct = { ...kaftan, colours: answered(navyInSmall, sand) }
      beforeEach(() => void read.mockImplementation(() => answer(sized)))

      const box = (place: number, size: string, description?: string) =>
        within(colour(place)).getByRole<HTMLInputElement>('checkbox', { name: size, description })
      const code = (place: number, size: string, description?: string) =>
        within(colour(place)).getByRole<HTMLInputElement>('textbox', {
          name: `${t('Products.code')} ${size}`,
          description,
        })
      const priceIn = (currency: Currency, place: number, size: string, description?: string) =>
        within(colour(place)).getByRole<HTMLInputElement>('textbox', {
          name: `${t('Variants.price', { currency })} ${size}`,
          description,
        })
      /** The one in euros. */
      const price = (place: number, size: string, description?: string) => priceIn('EUR', place, size, description)
      const typeIn = (field: HTMLInputElement, value: string) => fireEvent.change(field, { target: { value } })
      const typePrices = (place: number, size: string, ...typed: [TND: string, EUR: string, GBP: string]) =>
        kaftan.currencies.forEach((currency, at) => typeIn(priceIn(currency, place, size), typed[at]!))
      /** A number with a point, as this reader writes it. */
      const written = (number: string) => (reader === 'fr' ? number.replace('.', ',') : number)
      /** What stands in the three fields of a size. A number is given with a point. */
      const expectPrices = (place: number, size: string, ...numbers: [TND: string, EUR: string, GBP: string]) =>
        expect(kaftan.currencies.map((currency) => priceIn(currency, place, size).value)).toEqual(numbers.map(written))

      test('shows the shared list in its order, with a code and three prices where it is ticked. A saved one stays', async () => {
        await openKaftan()
        const boxes = (place: number) =>
          within(colour(place))
            .getAllByRole<HTMLInputElement>('checkbox')
            .map(({ labels, checked }) => [labels![0]!.textContent, checked])
        expect(boxes(1)).toEqual([
          ['S', true],
          ['M', false],
          ['L', false],
          [t('Variants.noLongerSold'), false],
        ])
        expect(boxes(2)).toEqual([
          ['S', false],
          ['M', false],
          ['L', false],
        ])
        const heads = within(colour(1)).getAllByRole('columnheader')
        const priceHeads = ['TND', 'EUR', 'GBP'].map((currency) => t('Variants.price', { currency }))
        expect(heads.map(({ textContent }) => textContent)).toEqual([
          t('Products.size'),
          t('Products.code'),
          ...priceHeads,
        ])
        expect(code(1, 'S').value).toBe('KFT-NAVY-S')
        expectPrices(1, 'S', '199.000', '59.90', '52.00')

        expect(box(1, 'S', t('Variants.saved')).ariaDisabled).toBe('true')
        fireEvent.click(box(1, 'S'))
        expect(box(1, 'S').checked).toBe(true)
        expect(button(t('Form.save'))).toBeNull()
      })

      test('says where the pieces of a new size are typed, and no longer once it is saved', async () => {
        await openKaftan()
        const note = (place: number) => within(colour(place)).queryByText(plain(t('Variants.piecesLater')))
        expect([note(1), note(2)]).toEqual([null, null])
        fireEvent.click(box(1, 'M'))
        expect(note(1)).not.toBeNull()
        expect(note(2)).toBeNull()
        fireEvent.click(box(1, 'M'))
        expect(note(1)).toBeNull()
      })

      test('sends them in the order of the list, each price in whole coins, then shows what the API kept', async () => {
        const kept = [
          { id: 'id-2', sizeId: 'id-s', code: 'KFT-SAND-S', prices: prices(199_500, 5990, 5200), forSale: true },
          { id: 'id-3', sizeId: 'id-l', code: 'KFT-SAND-L', prices: prices(215_000, 6500, 5600), forSale: true },
        ]
        save.mockImplementation(() =>
          answer({ ...sized, version: 5, colours: answered(navyInSmall, { ...sand, variants: kept }) }),
        )
        await openKaftan()
        for (const size of ['L', 'M', 'S']) fireEvent.click(box(2, size))
        // One that is not saved can be unticked again.
        fireEvent.click(box(2, 'M'))
        typeIn(code(2, 'S'), 'kft-sand-s')
        typePrices(2, 'S', '199,5', '59,90', '52')
        typeIn(code(2, 'L'), 'KFT-SAND-L')
        typePrices(2, 'L', '215', '65', '56.00')
        press(t('Form.save'))

        expect(await screen.findByText(t('Form.saved'))).toBeDefined()
        const variants = [
          { sizeId: 'id-s', code: 'kft-sand-s', prices: prices(199_500, 5990, 5200) },
          { sizeId: 'id-l', code: 'KFT-SAND-L', prices: prices(215_000, 6500, 5600) },
        ]
        const sent = {
          version: 4,
          texts: kaftan.texts,
          colours: [navyInSmall, { ...sand, variants }],
          categories,
          collections,
          facts,
          sizeGuideId: null,
        }
        expect(save.mock.calls).toEqual([['PUT /id-kaftan', sent]])
        expect(code(2, 'S').value).toBe('KFT-SAND-S')
        expectPrices(2, 'S', '199.500', '59.90', '52.00')
        expectPrices(2, 'L', '215.000', '65.00', '56.00')
        expect(box(2, 'L').ariaDisabled).toBe('true')
      })

      test('needs three typed prices for two colours in five sizes that cost the same everywhere', async () => {
        const sizes = ['S', 'M', 'L', 'XL', 'XXL']
        readSizes.mockImplementation(() =>
          answerSizes(...sizes.map((name) => ({ id: `id-${name}`, version: 1, name, texts: [] }))),
        )
        read.mockImplementation(() => answer(kaftan))
        save.mockImplementation(() => answer({ ...kaftan, version: 5 }))
        await openKaftan()
        fireEvent.click(box(1, 'S'))
        expectPrices(1, 'S', '', '', '')
        typePrices(1, 'S', '199', '59,90', '52')

        for (const place of [1, 2]) {
          for (const size of sizes) {
            if (!box(place, size).checked) fireEvent.click(box(place, size))
            typeIn(code(place, size), `KFT-${place}-${size}`)
          }
        }
        // Whoever typed three prices sees all of them before anything is saved.
        expectPrices(1, 'XXL', '199.000', '59.90', '52.00')
        expectPrices(2, 'S', '199.000', '59.90', '52.00')
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.saved'))).toBeDefined()
        const variants = (place: number) =>
          sizes.map((size) => ({ sizeId: `id-${size}`, code: `KFT-${place}-${size}`, prices: usual }))
        expect(save.mock.lastCall![1]).toMatchObject({
          colours: [{ variants: variants(1) }, { variants: variants(2) }],
        })
      })

      test('begins a ticked size with the prices of the nearest one, in the whole product and in each currency', async () => {
        const [extraSmall, extraLarge] = [
          { id: 'id-xs', version: 1, name: 'XS', texts: [] },
          { id: 'id-xl', version: 1, name: 'XL', texts: [] },
        ]
        readSizes.mockImplementation(() => answerSizes(extraSmall, small, medium, large, extraLarge))
        const dear = {
          ...inSmall,
          id: 'id-2',
          sizeId: 'id-xl',
          code: 'KFT-NAVY-XL',
          prices: prices(260_000, 7900, 6900),
        }
        // An old one: it has no price in pounds.
        const old = { ...inSmall, id: 'id-3', sizeId: 'id-m', code: 'KFT-SAND-M', prices: prices(220_000, 6500, null) }
        const colours = answered({ ...navy, variants: [inSmall, dear] }, { ...sand, variants: [old] })
        read.mockImplementation(() => answer({ ...kaftan, colours }))
        await openKaftan()

        fireEvent.click(box(1, 'XS'))
        expectPrices(1, 'XS', '199.000', '59.90', '52.00')
        // M of the other colour is as near as XL of this one. This colour comes first.
        fireEvent.click(box(1, 'L'))
        expectPrices(1, 'L', '260.000', '79.00', '69.00')
        // The same size of the other colour is nearer than any neighbour.
        fireEvent.click(box(2, 'S'))
        expectPrices(2, 'S', '199.000', '59.90', '52.00')
        // It has no price in pounds, so that one comes from the next. S and L are as near: the smaller one comes first.
        fireEvent.click(box(1, 'M'))
        expectPrices(1, 'M', '220.000', '65.00', '52.00')
      })

      test('takes the smaller of two sizes that are as near, whichever of the other colours comes first', async () => {
        const inLarge = { ...inSmall, id: 'id-2', sizeId: 'id-l', prices: prices(260_000, 7900, 6900) }
        const colours = answered({ ...navy, variants: [inLarge] }, { ...sand, variants: [inSmall] })
        read.mockImplementation(() => answer({ ...kaftan, colours }))
        await openKaftan()
        press(t('Colours.add'))
        fireEvent.click(box(3, 'M'))
        expectPrices(3, 'M', '199.000', '59.90', '52.00')
      })

      test('marks a saved size as no longer sold and takes that back, in the same save. A new one has no such mark', async () => {
        const mark = (size: string) =>
          screen.queryByRole<HTMLInputElement>('checkbox', { name: `${t('Variants.noLongerSold')} ${size}` })
        const marked = { ...navy, variants: [{ ...inSmall, forSale: false }] }
        save.mockImplementation(() => answer({ ...sized, version: 5, colours: answered(marked, sand) }))
        await openKaftan()
        fireEvent.click(box(1, 'M'))
        expect(mark('M')).toBeNull()
        fireEvent.click(box(1, 'M'))

        expect(mark('S')!.checked).toBe(false)
        fireEvent.click(mark('S')!)
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.saved'))).toBeDefined()
        expect(mark('S')!.checked).toBe(true)
        expect(code(1, 'S').value).toBe('KFT-NAVY-S')
        expectPrices(1, 'S', '199.000', '59.90', '52.00')

        fireEvent.click(mark('S')!)
        press(t('Form.save'))
        await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2))
        expect(save.mock.calls.map(([, sent]) => sent)).toEqual([
          {
            version: 4,
            texts: kaftan.texts,
            colours: [marked, sand],
            categories,
            collections,
            facts,
            sizeGuideId: null,
          },
          {
            version: 5,
            texts: kaftan.texts,
            colours: [navyInSmall, sand],
            categories,
            collections,
            facts,
            sizeGuideId: null,
          },
        ])
      })

      test('keeps a text that is no price in its field and says so there. It never goes out as a price', async () => {
        save.mockImplementation(() =>
          problem(400, [{ field: '/colours/0/variants/0/prices/1/amount', code: 'missing' }]),
        )
        await openKaftan()
        typeIn(price(1, 'S'), '1.250')
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.refused'))).toBeDefined()
        const variants = [{ ...inSmall, prices: prices(199_000, null, 5200) }]
        const sent = {
          version: 4,
          texts: kaftan.texts,
          colours: [{ ...navy, variants }, sand],
          categories,
          collections,
          facts,
          sizeGuideId: null,
        }
        expect(save.mock.calls).toEqual([['PUT /id-kaftan', sent]])
        const wrong = price(1, 'S', t('Variants.notAPrice', { example: written('199.90') }))
        expect([wrong.value, wrong.ariaInvalid]).toEqual(['1.250', 'true'])
        expect(document.activeElement).toBe(wrong)
        // The prices beside it are right.
        expect((['TND', 'GBP'] as const).map((currency) => priceIn(currency, 1, 'S').ariaInvalid)).toEqual([
          'false',
          'false',
        ])

        // Nothing at all is another reason.
        typeIn(wrong, '')
        expect(wrong.ariaInvalid).toBe('false')
        press(t('Form.save'))
        await vi.waitFor(() => expect(price(1, 'S', t('FieldCode.missing')).value).toBe(''))
      })

      test('says how it read a price in dinars that could be meant in two ways. That is a hint, and no fault', async () => {
        save.mockImplementation(() =>
          answer({
            ...sized,
            colours: answered({ ...navy, variants: [{ ...inSmall, prices: prices(1250, 5990, 5200) }] }),
          }),
        )
        await openKaftan()
        const notes = (field: HTMLInputElement) =>
          field
            .getAttribute('aria-describedby')
            ?.split(' ')
            .map((id) => document.getElementById(id)?.textContent)
        const inDinars = priceIn('TND', 1, 'S')
        // "199.000" comes from the store.
        expect(notes(inDinars)).toBeUndefined()

        typeIn(inDinars, '1,250')
        expect(notes(inDinars)).toEqual([t('Variants.readAs', { dinars: 1, millimes: 250, whole: 1250 })])
        expect(inDinars.ariaInvalid).toBe('false')
        // What the next size begins with, nobody has typed there.
        fireEvent.click(box(1, 'M'))
        expect(priceIn('TND', 1, 'M').value).toBe(written('1.250'))
        expect(notes(priceIn('TND', 1, 'M'))).toBeUndefined()
        fireEvent.click(box(1, 'M'))
        typeIn(inDinars, '1250')
        expect(notes(inDinars)).toBeUndefined()

        typeIn(inDinars, '1.250')
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.saved'))).toBeDefined()
        expect(save.mock.lastCall![1]).toMatchObject({
          colours: [{ variants: [{ prices: prices(1250, 5990, 5200) }] }, {}],
        })
        expect(notes(priceIn('TND', 1, 'S'))).toBeUndefined()
      })

      test('says what the smallest price is when one is below it, here in dinars, and marks its field', async () => {
        save.mockImplementation(() =>
          problem(400, [{ field: '/colours/0/variants/0/prices/0/amount', code: 'too-small' }]),
        )
        await openKaftan()
        typeIn(priceIn('TND', 1, 'S'), '0')
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.refused'))).toBeDefined()
        const wrong = priceIn('TND', 1, 'S', t('Variants.smallestPrice', { smallest: written('0.001') }))
        expect([wrong.value, wrong.ariaInvalid]).toEqual(['0', 'true'])
        expect(document.activeElement).toBe(wrong)
      })

      test('has an empty field where an old size has no price in a currency, and says there that a save needs one', async () => {
        const old = { ...navy, variants: [{ ...inSmall, prices: prices(199_000, 5990, null) }] }
        read.mockImplementation(() => answer({ ...sized, colours: answered(old, sand) }))
        save.mockImplementation(() =>
          problem(400, [{ field: '/colours/0/variants/0/prices/2/amount', code: 'missing' }]),
        )
        await openKaftan()
        expectPrices(1, 'S', '199.000', '59.90', '')
        type('name', 'fr', 'Caftan')
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.refused'))).toBeDefined()
        expect(document.activeElement).toBe(priceIn('GBP', 1, 'S', t('FieldCode.missing')))
      })

      test('says nothing wrong of the prices that a size brings when it is ticked again after a refusal', async () => {
        read.mockImplementation(() => answer(kaftan))
        save.mockImplementation(() =>
          problem(400, [{ field: '/colours/1/variants/0/prices/0/amount', code: 'missing' }]),
        )
        await openKaftan()
        fireEvent.click(box(2, 'S'))
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.refused'))).toBeDefined()
        expect(priceIn('TND', 2, 'S', t('FieldCode.missing')).ariaInvalid).toBe('true')

        fireEvent.click(box(1, 'M'))
        typePrices(1, 'M', '199', '59,90', '52')
        fireEvent.click(box(2, 'S'))
        fireEvent.click(box(2, 'S'))
        expectPrices(2, 'S', '199.000', '59.90', '52.00')
        expect(priceIn('TND', 2, 'S').ariaInvalid).toBe('false')
      })

      test('puts each reason beside its field, wherever its colour goes, until that very value is changed', async () => {
        save.mockImplementation(() =>
          problem(400, [
            { field: '/colours/0/variants/0/code', code: 'not-valid' },
            { field: '/colours/3/variants/0/code', code: 'too-long' },
            { field: '/colours/3/variants/0/prices/1/amount', code: 'too-large' },
          ]),
        )
        await openKaftan()
        typeIn(code(1, 'S'), 'A B')
        // Two that have no id yet.
        for (const place of [3, 4]) {
          press(t('Colours.add'))
          fireEvent.click(box(place, 'M'))
          typeIn(code(place, 'M'), 'LONG')
          typeIn(price(place, 'M'), '99999999')
        }
        press(t('Form.save'))
        expect(await screen.findByText(t('Form.refused'))).toBeDefined()
        expect(document.activeElement).toBe(code(1, 'S', t('Variants.notACode')))
        expect(code(4, 'M', t('FieldCode.too-long')).ariaInvalid).toBe('true')
        expect(price(4, 'M', t('FieldCode.too-large')).ariaInvalid).toBe('true')

        for (const place of [4, 3, 2]) press(t('Colours.up', { place }))
        // Nothing of its names is as it was sent, and it has one size more.
        for (const language of ['ar', 'fr', 'en'] as const) typeName(1, language, 'Black')
        fireEvent.click(box(1, 'S'))
        expect(code(2, 'S', t('Variants.notACode'))).toBeDefined()
        expect(code(1, 'M', t('FieldCode.too-long'))).toBeDefined()
        expect(price(1, 'M', t('FieldCode.too-large'))).toBeDefined()
        const right = [code(1, 'S'), price(1, 'S'), code(4, 'M'), price(4, 'M')]
        expect(right.map(({ ariaInvalid }) => ariaInvalid)).toEqual(['false', 'false', 'false', 'false'])

        typeIn(code(1, 'M'), 'SHORT')
        expect(code(1, 'M').ariaInvalid).toBe('false')
        expect(price(1, 'M', t('FieldCode.too-large'))).toBeDefined()
      })

      test('leads to the shared list beside this page, also when it is empty, and shows a size added there', async () => {
        readSizes.mockImplementation(() => answerSizes())
        read.mockImplementation(() => answer(kaftan))
        await openKaftan()
        typeName(1, 'fr', 'Bleu marine')
        const link = within(colour(1)).getByRole<HTMLAnchorElement>('link', { name: t('Variants.list') })
        expect([link.pathname, link.target]).toEqual(['/ziwi/products/sizes', '_blank'])
        expect(within(colour(1)).getByText(t('Variants.empty'))).toBeDefined()
        expect(within(colour(1)).queryByRole('checkbox')).toBeNull()

        readSizes.mockImplementation(() => answerSizes(small))
        // Whoever comes back to the page makes it ask again.
        act(() => void window.dispatchEvent(new Event('visibilitychange')))
        expect(await within(colour(1)).findByRole('checkbox', { name: 'S' })).toBeDefined()
        expect(screen.queryByText(t('Variants.empty'))).toBeNull()
        expect(nameOf(1, 'fr').value).toBe('Bleu marine')
      })
    })
  })

  test('says what to do when a save gets no answer: a new product may be in the list already', async () => {
    save.mockImplementation(noAnswer)
    const router = await openKaftan()
    type('name', 'fr', 'Caftan')
    press(t('Form.save'))
    expect(await screen.findByText(t('Form.notConfirmed'))).toBeDefined()

    // Past the question that comes first. It has its own tests, in Form.test.tsx.
    await act(() => router.navigate({ to: '/products/new', ignoreBlocker: true }))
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
    await form()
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
    // Past the question that comes first. It has its own tests, in Form.test.tsx.
    await act(() => router.navigate({ to: '/products/$id', params: { id: 'id-coat' }, ignoreBlocker: true }))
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

  test.each([
    ['it', () => read.mockImplementation(noAnswer), () => read.mockImplementation(() => answer(kaftan))],
    [
      'the list of sizes',
      () => readSizes.mockImplementation(noAnswer),
      () => readSizes.mockImplementation(() => answerSizes(small)),
    ],
  ])('says when %s could not be loaded, and asks again', async (_, fail, work) => {
    fail()
    open('/products/id-kaftan')
    expect(await screen.findByText(t('Page.failed'))).toBeDefined()
    expect(screen.queryByRole('textbox')).toBeNull()

    work()
    press(t('List.tryAgain'))
    await title(kaftanName)
    await form()
    expect(values('name')).toEqual({ ar: 'قفطان', fr: '', en: 'Kaftan' })
    expect(screen.queryByText(t('Page.failed'))).toBeNull()
  })
})
