import { createBrowserHistory, createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type {
  AdminProduct,
  AdminProductList,
  CategoryList,
  CollectionList,
  ProblemDetails,
  SizeList,
  WrongField,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { chosenFile } from '../../../api/test/support/chosen-file.mjs'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductPage'
import type { NotAddedReason } from './picturesQuery'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

// The pictures on the page of a product. What the rest of that page does stands in ProductPage.test.tsx.

type Picture = AdminProduct['colours'][number]['pictures'][number]

const LANGUAGES = ['ar', 'fr', 'en'] as const
const names = (name: string) => LANGUAGES.map((language) => ({ language, name }))
const words = (given: Partial<Record<Language, string>> = {}) =>
  LANGUAGES.map((language) => ({ language, text: given[language] ?? null }))
const picture = (id: string, texts: Partial<Record<Language, string>> = {}): Picture => ({
  id,
  width: 900,
  height: 1200,
  texts: words(texts),
})
const colour = (name: string, ...pictures: Picture[]): AdminProduct['colours'][number] => ({
  id: `id-${name}`,
  missing: [],
  texts: names(name),
  variants: [],
  pictures,
  model: null,
})

/** What the API holds now. */
let stored: AdminProduct
const readProduct = vi.fn<() => Promise<Response>>()
const readList = vi.fn<() => Promise<Response>>()
const saveProduct = vi.fn<(sent: { colours: object[] }) => Promise<Response>>()
const sendPicture = vi.fn<(colourId: string, type: string | null, signal: AbortSignal) => Promise<Response>>()
const takeAway = vi.fn<(id: string) => Promise<Response>>()

const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
const problem = (status: number, ...fields: WrongField[]) =>
  Response.json(
    { type: '', title: '', status, detail: '', ...(fields.length > 0 && { fields }) } satisfies ProblemDetails,
    { status },
  )
/** The API has these pictures in Navy from now on. */
const hold = (...pictures: Picture[]) => {
  stored = { ...stored, colours: stored.colours.map((one) => (one.id === 'id-Navy' ? { ...one, pictures } : one)) }
}
const held = () => stored.colours[0]!.pictures
/** The API makes a picture of a file, puts it at the end of its colour and answers. */
function keep(id: string, colourId = 'id-Navy') {
  const { texts, ...answer } = picture(id)
  const colours = stored.colours.map((one) =>
    one.id === colourId ? { ...one, pictures: [...one.pictures, { ...answer, texts }] } : one,
  )
  stored = { ...stored, colours }
  return Response.json(answer, { status: 201 })
}
/** Lets each file wait until the test answers it. The files in the order in which they arrived. */
function answerLater() {
  const arrived: { colourId: string; answer: (response: Response) => void }[] = []
  sendPicture.mockImplementation(
    (colourId) =>
      new Promise((answer) => arrived.push({ colourId, answer: (response) => act(() => answer(response)) })),
  )
  return async (count: number) => {
    await vi.waitFor(() => expect(arrived).toHaveLength(count))
    return arrived[count - 1]!
  }
}

beforeEach(() => {
  stored = {
    id: 'id-kaftan',
    version: 4,
    state: 'in-shop',
    texts: [
      { language: 'ar', name: 'قفطان', description: null },
      { language: 'fr', name: null, description: null },
      { language: 'en', name: 'Kaftan', description: null },
    ],
    colours: [
      colour('Navy', picture('one', { en: 'From the front' }), picture('two')),
      colour('Sand', picture('sand')),
      colour('White'),
    ],
    categories: [],
    collections: [],
    facts: { fit: null, fabric: [], lining: [], care: [], origin: null },
    sizeGuideId: null,
    stock: [],
    currencies: ['TND', 'EUR', 'GBP'],
    mainLanguage: 'en',
  }
  readProduct.mockImplementation(() => Promise.resolve(Response.json(stored)))
  readList.mockImplementation(() => {
    const products = [{ id: stored.id, state: stored.state, texts: stored.texts, colours: [] }]
    const list: AdminProductList = { products, page: 1, size: 24, total: 1, mainLanguage: 'en' }
    return Promise.resolve(Response.json(list))
  })
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/products') return readList()
    if (pathname === '/api/admin/ziwi/sizes') return Response.json({ sizes: [] } satisfies SizeList)
    if (pathname === '/api/admin/ziwi/categories') {
      return Response.json({ categories: [], mainLanguage: 'en' } satisfies CategoryList)
    }
    if (pathname === '/api/admin/ziwi/collections') {
      return Response.json({ collections: [], mainLanguage: 'en' } satisfies CollectionList)
    }
    if (pathname === '/api/admin/ziwi/facts') return Response.json({ fibres: [], countries: [] })
    if (pathname === '/api/admin/ziwi/size-guides') return Response.json({ sizeGuides: [], mainLanguage: 'en' })
    if (pathname.endsWith('/pictures')) {
      return sendPicture(pathname.split('/').at(-2)!, request.headers.get('content-type'), request.signal)
    }
    if (request.method === 'DELETE') return takeAway(pathname.split('/').at(-1)!)
    return request.method === 'GET'
      ? readProduct()
      : saveProduct((await request.json()) as Parameters<typeof saveProduct>[0])
  })
  vi.stubGlobal('scrollTo', vi.fn())
  // jsdom knows the element and neither of its functions.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement, answer = '') {
      this.open = false
      this.returnValue = answer
      this.dispatchEvent(new Event('close'))
    },
  })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  for (const mock of [readProduct, readList, saveProduct, sendPicture, takeAway]) mock.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A new load begins with this event, and so does a tab that is closed. When a page objects to it, the browser asks. */
const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

describe.each(Object.keys(languages) as Language[])('the pictures of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })

  async function openKaftan(history = createMemoryHistory({ initialEntries: ['/ziwi/products/id-kaftan'] })) {
    rememberLanguage(reader)
    const router = createAppRouter(history)
    render(<RouterProvider router={router} />)
    await screen.findByRole('group', { name: t('Colours.title') })
    return router
  }
  /** The part with the pictures of a colour. */
  const part = (place = 1) =>
    within(
      within(screen.getByRole('group', { name: t('Colours.colour', { place }) })).getByRole('group', {
        name: t('Pictures.title'),
      }),
    )
  /** The pictures that stand there, in their order. */
  const shown = (place = 1) =>
    part(place)
      .queryAllByRole<HTMLImageElement>('img')
      .map(({ src }) => new URL(src).pathname.split('/').at(-2))
  const files = (place = 1) => part(place).getByLabelText<HTMLInputElement>(t('Pictures.add'))
  const choose = (names: string[], place = 1) =>
    fireEvent.change(files(place), {
      target: { files: names.map((name) => chosenFile(name)) },
    })
  const line = (place = 1) => part(place).getByRole('status').textContent
  const reads = (text: string, place = 1) => vi.waitFor(() => expect(line(place)).toBe(text))
  const refusals = (place = 1) =>
    part(place)
      .queryAllByRole('listitem')
      .map(({ textContent }) => textContent)
      .filter((text) => text.includes('\u2068'))
  const refused = (reason: NotAddedReason, name: string) => t(`Pictures.${reason}`, { name: `\u2068${name}\u2069` })
  const press = (name: string, place = 1) => fireEvent.click(part(place).getByRole('button', { name }))
  const save = () => fireEvent.click(screen.getByRole('button', { name: t('Form.save') }))
  const productName = () => screen.getAllByRole<HTMLInputElement>('textbox')[0]!
  const typeName = (value: string) => fireEvent.change(productName(), { target: { value } })
  /** What the last save says of the pictures of each colour. */
  const sent = () =>
    saveProduct.mock.calls.at(-1)![0].colours.map((colour) => (colour as { pictures: unknown }).pictures)
  const chooseReports = () => fireEvent.click(screen.getByRole('link', { name: t('Menu.reports') }))

  test('stand at their colour as small files, in their order. A colour that is not saved says that it has to be', async () => {
    await openKaftan()
    expect([shown(1), shown(2), shown(3)]).toEqual([['one', 'two'], ['sand'], []])
    const [first, second] = part().getAllByRole<HTMLImageElement>('img')
    expect(new URL(first!.src).pathname).toBe('/api/admin/ziwi/pictures/one/400.webp')
    expect([first!.getAttribute('loading'), first!.width, first!.height]).toEqual(['lazy', 900, 1200])
    expect([first!.alt, second!.alt]).toEqual([
      reader === 'en' ? 'From the front' : t('Pictures.picture', { place: 1 }),
      t('Pictures.picture', { place: 2 }),
    ])
    const { multiple, accept } = files()
    expect([multiple, accept]).toEqual([true, 'image/jpeg,image/png,image/webp'])

    fireEvent.click(screen.getByRole('button', { name: t('Colours.add') }))
    expect(part(4).getByText(t('Pictures.saveFirst'))).toBeDefined()
    expect(part(4).queryByLabelText(t('Pictures.add'))).toBeNull()
  })

  test('go one after the other, with the number of the one that is on its way, and a second colour waits', async () => {
    const arrived = answerLater()
    await openKaftan()
    choose(['a.jpg', 'b.jpg'])
    choose(['c.jpg'], 3)
    const first = await arrived(1)
    await reads(t('Pictures.sending', { nth: 1, total: 2 }))
    await reads(t('Pictures.waiting'), 3)
    expect(sendPicture).toHaveBeenCalledTimes(1)
    expect(sendPicture.mock.calls[0]!.slice(0, 2)).toEqual(['id-Navy', 'image/jpeg'])

    first.answer(keep('a'))
    const second = await arrived(2)
    await reads(t('Pictures.sending', { nth: 2, total: 2 }))
    expect(shown()).toEqual(['one', 'two', 'a'])

    second.answer(keep('b'))
    const third = await arrived(3)
    expect(third.colourId).toBe('id-White')
    await reads(t('Pictures.added', { added: 2, total: 2 }))
    await reads(t('Pictures.sending', { nth: 1, total: 1 }), 3)
    third.answer(keep('c', 'id-White'))
    await reads(t('Pictures.added', { added: 1, total: 1 }), 3)
    expect([shown(1), shown(3)]).toEqual([['one', 'two', 'a', 'b'], ['c']])
    expect(saveProduct).not.toHaveBeenCalled()
  })

  test('names each file that is refused with its reason, and keeps the others', async () => {
    const answers = [
      () => problem(400, { field: '', code: 'too-small' }),
      () => problem(400, { field: '', code: 'too-large' }),
      () => keep('good'),
      () => problem(400, { field: '', code: 'not-a-picture' }),
      () => problem(415),
      () => problem(503),
      () => Response.json({ type: '/problems/being-saved', status: 503 }, { status: 503 }),
      // On the server nginx answers for a file that is too big, with a page of its own.
      () => new Response('<html>413</html>', { status: 413 }),
    ]
    sendPicture.mockImplementation(() => Promise.resolve(answers.shift()!()))
    await openKaftan()
    choose(['small.jpg', 'huge.png', 'good.jpg', 'half.jpg', 'phone.heic', 'waits.jpg', 'held.jpg', 'big.jpg'])

    await reads(t('Pictures.added', { added: 1, total: 8 }))
    expect(refusals()).toEqual([
      refused('too-small', 'small.jpg'),
      refused('too-large', 'huge.png'),
      refused('not-a-picture', 'half.jpg'),
      refused('not-a-picture', 'phone.heic'),
      refused('busy', 'waits.jpg'),
      refused('beingSaved', 'held.jpg'),
      refused('too-big', 'big.jpg'),
    ])
    expect(shown()).toEqual(['one', 'two', 'good'])

    // The next ones begin a new count.
    sendPicture.mockImplementation(() => Promise.resolve(keep('next')))
    choose(['next.jpg'])
    await reads(t('Pictures.added', { added: 1, total: 1 }))
    expect(refusals()).toEqual([])
  })

  test('are not sent at all when they are bigger than the API takes', async () => {
    await openKaftan()
    const chosen = [20, 21].map((megabytes) => {
      const size = megabytes * 1024 * 1024
      return Object.defineProperty(chosenFile(`${megabytes}.jpg`), 'size', { value: size })
    })
    sendPicture.mockImplementation(() => Promise.resolve(keep('fits')))
    fireEvent.change(files(), { target: { files: chosen } })
    await reads(t('Pictures.added', { added: 1, total: 2 }))
    expect(refusals()).toEqual([refused('too-big', '21.jpg')])
    expect(sendPicture).toHaveBeenCalledTimes(1)
  })

  test('have a minute each. Every other question still ends after five seconds', async () => {
    const limits: { milliseconds: number; end: () => void }[] = []
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((milliseconds) => {
      const controller = new AbortController()
      limits.push({ milliseconds, end: () => controller.abort(new DOMException('', 'TimeoutError')) })
      return controller.signal
    })
    const end = (limit: number) =>
      act(() => {
        for (const { milliseconds, end } of limits) if (milliseconds === limit) end()
      })
    sendPicture.mockImplementation(
      (_colour, _type, signal) =>
        new Promise((_, fail) => signal.addEventListener('abort', () => fail(signal.reason as Error))),
    )
    await openKaftan()
    choose(['big.jpg'])
    await vi.waitFor(() => expect(sendPicture).toHaveBeenCalled())
    expect(new Set(limits.map(({ milliseconds }) => milliseconds))).toEqual(new Set([5_000, 60_000]))
    end(5_000)
    await reads(t('Pictures.sending', { nth: 1, total: 1 }))
    expect(refusals()).toEqual([])

    end(60_000)
    await vi.waitFor(() => expect(refusals()).toEqual([refused('lost', 'big.jpg')]))
  })

  test('without an answer it shows what is there by now, and sends nothing a second time by itself', async () => {
    sendPicture.mockImplementation(() => {
      // It did arrive. Only the answer got lost.
      keep('arrived')
      return noAnswer()
    })
    await openKaftan()
    choose(['a.jpg'])
    await vi.waitFor(() => expect(refusals()).toEqual([refused('lost', 'a.jpg')]))
    expect(shown()).toEqual(['one', 'two', 'arrived'])
    expect(sendPicture).toHaveBeenCalledTimes(1)
    expect(part().queryByRole('alert')).toBeNull()
  })

  test('says so when it cannot look what is there, and looks again when it is asked to', async () => {
    await openKaftan()
    sendPicture.mockImplementation(() => {
      keep('arrived')
      return noAnswer()
    })
    readProduct.mockImplementation(noAnswer)
    choose(['a.jpg'])
    const old = within(await part().findByRole('alert'))
    expect(old.getByText(t('Pictures.old'))).toBeDefined()
    expect(shown()).toEqual(['one', 'two'])

    readProduct.mockImplementation(() => Promise.resolve(Response.json(stored)))
    fireEvent.click(old.getByRole('button', { name: t('List.tryAgain') }))
    await vi.waitFor(() => expect(shown()).toEqual(['one', 'two', 'arrived']))
    expect(part().queryByRole('alert')).toBeNull()
    expect(refusals()).toEqual([refused('lost', 'a.jpg')])
  })

  test('are sorted and described in the one save of the product, together with what else was typed', async () => {
    await openKaftan()
    typeName('Long kaftan')
    press(t('Pictures.down', { place: 1 }))
    expect(shown()).toEqual(['two', 'one'])
    expect(document.activeElement?.getAttribute('aria-label')).toBe(t('Pictures.down', { place: 2 }))

    press(t('Pictures.textOf', { place: 1 }))
    const field = (language: Language) =>
      part()
        .getAllByRole<HTMLInputElement>('textbox')
        .find(({ lang }) => lang === language)!
    const about = (language: Language) =>
      document.getElementById(field(language).getAttribute('aria-describedby') ?? '')?.textContent
    // What the shop says without one. In French the product has no name: there it is the one in the main language, as it is typed now.
    const without = (name: string) => t('Pictures.withoutText', { name: `\u2068${name}\u2069` })
    expect(LANGUAGES.map(about)).toEqual([
      without('قفطان – Navy'),
      without('Long kaftan – Navy'),
      without('Long kaftan – Navy'),
    ])
    fireEvent.change(field('ar'), { target: { value: 'من الخلف' } })
    expect(about('ar')).toBeUndefined()

    saveProduct.mockImplementation(() => {
      const [one, two] = held()
      hold({ ...two!, texts: words({ ar: 'من الخلف' }) }, one!)
      stored = { ...stored, version: 5 }
      return Promise.resolve(Response.json(stored))
    })
    save()
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    expect(sent()).toEqual([
      [
        { id: 'two', texts: words({ ar: 'من الخلف' }) },
        { id: 'one', texts: words({ en: 'From the front' }) },
      ],
      [{ id: 'sand', texts: words() }],
      [],
    ])
    expect(shown()).toEqual(['two', 'one'])
  })

  test('that arrive or go while something is typed join it: nothing typed is lost, and the save names them', async () => {
    await openKaftan()
    typeName('Long kaftan')
    press(t('Pictures.down', { place: 1 }))
    sendPicture.mockImplementation(() => Promise.resolve(keep('new')))
    choose(['new.jpg'])
    await vi.waitFor(() => expect(shown()).toEqual(['two', 'one', 'new']))
    takeAway.mockImplementation((id) => {
      hold(...held().filter((one) => one.id !== id))
      return Promise.resolve(new Response(null, { status: 204 }))
    })
    press(t('Pictures.takeAway', { place: 1 }))
    fireEvent.click(screen.getByRole('button', { name: t('Pictures.confirm') }))
    await vi.waitFor(() => expect(shown()).toEqual(['one', 'new']))
    expect(productName().value).toBe('Long kaftan')

    saveProduct.mockImplementation(() => Promise.resolve(Response.json({ ...stored, version: 5 })))
    save()
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    expect(sent()[0]).toMatchObject([{ id: 'one' }, { id: 'new' }])
  })

  test('that somebody else added are shown when the save is refused, with what was typed, and the next save is kept', async () => {
    await openKaftan()
    typeName('Long kaftan')
    press(t('Pictures.down', { place: 1 }))
    hold(...held(), picture('of-somebody-else'))
    saveProduct.mockImplementation(() =>
      Promise.resolve(problem(409, { field: '/colours/0/pictures', code: 'changed' })),
    )
    save()

    expect(await screen.findByText(t('Form.refused'))).toBeDefined()
    expect(shown()).toEqual(['two', 'one', 'of-somebody-else'])
    expect(part().getByText(t('Pictures.changed'))).toBeDefined()
    expect(files().ariaInvalid).toBe('true')
    expect(files()).toBe(document.activeElement)
    expect(screen.queryByRole('button', { name: t('Form.openNew') })).toBeNull()

    saveProduct.mockImplementation(() => Promise.resolve(Response.json({ ...stored, version: 5 })))
    save()
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    expect(sent()[0]).toMatchObject([{ id: 'two' }, { id: 'one' }, { id: 'of-somebody-else' }])
    expect(part().queryByText(t('Pictures.changed'))).toBeNull()
  })

  test('stay when the answer of a save that began before them arrives after them', async () => {
    let arrive = () => {}
    const old = { ...stored, version: 5 }
    saveProduct.mockImplementation(() => new Promise((done) => (arrive = () => done(Response.json(old)))))
    sendPicture.mockImplementation(() => Promise.resolve(keep('new')))
    await openKaftan()
    typeName('Long kaftan')
    save()
    await vi.waitFor(() => expect(saveProduct).toHaveBeenCalled())
    choose(['new.jpg'])
    await vi.waitFor(() => expect(shown()).toEqual(['one', 'two', 'new']))
    act(arrive)
    expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    await vi.waitFor(() => expect(shown()).toEqual(['one', 'two', 'new']))
  })

  test('say at its field why a text was refused, also when its texts were closed again', async () => {
    await openKaftan()
    press(t('Pictures.textOf', { place: 2 }))
    const text = part()
      .getAllByRole<HTMLInputElement>('textbox')
      .find(({ lang }) => lang === 'fr')!
    fireEvent.change(text, { target: { value: 'x'.repeat(501) } })
    press(t('Pictures.textOf', { place: 2 }))
    expect(part().queryAllByRole('textbox')).toHaveLength(0)
    saveProduct.mockImplementation(() =>
      Promise.resolve(problem(400, { field: '/colours/0/pictures/1/texts/1/text', code: 'too-long' })),
    )
    save()

    expect(await part().findByText(t('FieldCode.too-long'))).toBeDefined()
    const field = document.activeElement as HTMLInputElement
    expect(field.lang).toBe('fr')
    expect(files().ariaInvalid).toBe('false')

    // The reason goes with the first key. The field stays, and the keyboard in it.
    fireEvent.change(field, { target: { value: 'x'.repeat(500) } })
    expect(part().queryByText(t('FieldCode.too-long'))).toBeNull()
    expect(field).toBe(document.activeElement)
    expect(field.value).toHaveLength(500)
  })

  test.each(['comes', 'goes'])('make the list forget the word that held before, when one %s', async (way) => {
    await openKaftan()
    const toTheList = () =>
      fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: t('Menu.products') }))
    toTheList()
    fireEvent.click(await screen.findByRole('link', { name: reader === 'ar' ? 'قفطان' : 'Kaftan' }))
    await screen.findByRole('group', { name: t('Colours.title') })
    if (way === 'comes') {
      sendPicture.mockImplementation(() => Promise.resolve(keep('new')))
      choose(['new.jpg'])
      await reads(t('Pictures.added', { added: 1, total: 1 }))
    } else {
      takeAway.mockImplementation(() => {
        hold(picture('one'))
        return Promise.resolve(new Response(null, { status: 204 }))
      })
      press(t('Pictures.takeAway', { place: 2 }))
      fireEvent.click(await screen.findByRole('button', { name: t('Pictures.confirm') }))
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    }

    readList.mockImplementation(() => new Promise(() => {}))
    toTheList()
    await screen.findByRole('heading', { level: 1, name: t('Menu.products') })
    expect(screen.queryByRole('table')).toBeNull()
  })

  describe('and one that is taken away', () => {
    const question = (name?: string) => screen.findByRole('alertdialog', { name })
    const answers = async () => within(await question()).getAllByRole('button')

    test('is asked for with the picture beside the question, and stays when somebody keeps it', async () => {
      await openKaftan()
      press(t('Pictures.takeAway', { place: 2 }))
      const dialog = await question(t('Pictures.question'))
      expect(dialog.querySelector('img')!.src).toMatch(/\/two\/400\.webp$/)
      expect((await answers()).map(({ textContent }) => textContent)).toEqual([
        t('Pictures.keep'),
        t('Pictures.confirm'),
      ])
      fireEvent.click((await answers())[0]!)
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(takeAway).not.toHaveBeenCalled()
      expect(shown()).toEqual(['one', 'two'])
    })

    test('is gone at once, and the keyboard stands on the field for new ones', async () => {
      takeAway.mockImplementation((id) => {
        hold(...held().filter((one) => one.id !== id))
        return Promise.resolve(new Response(null, { status: 204 }))
      })
      await openKaftan()
      press(t('Pictures.takeAway', { place: 1 }))
      fireEvent.click((await answers())[1]!)
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(takeAway.mock.calls).toEqual([['one']])
      expect(shown()).toEqual(['two'])
      expect(files()).toBe(document.activeElement)
      expect(screen.queryByRole('button', { name: t('Form.save') })).toBeNull()
    })

    test('says that the colour leaves the shop when it is the last one of a colour that is in it', async () => {
      await openKaftan()
      press(t('Pictures.takeAway', { place: 1 }), 2)
      await question(t('Pictures.questionLast'))
      cleanup()

      stored = { ...stored, state: 'hidden' }
      await openKaftan()
      press(t('Pictures.takeAway', { place: 1 }), 2)
      await question(t('Pictures.question'))
    })

    test('says when it is not certain. The second try finds nothing any more, and that is as good', async () => {
      takeAway.mockImplementationOnce(() => {
        hold(held()[0]!)
        return noAnswer()
      })
      await openKaftan()
      press(t('Pictures.takeAway', { place: 2 }))
      fireEvent.click((await answers())[1]!)
      expect(await within(await question()).findByText(t('Pictures.notCertain'))).toBeDefined()

      takeAway.mockImplementation(() => Promise.resolve(problem(404)))
      fireEvent.click((await answers())[1]!)
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(shown()).toEqual(['one'])
    })
  })

  test('one stays when somebody else is saving the product, and its question says so', async () => {
    takeAway.mockResolvedValue(Response.json({ type: '/problems/being-saved', status: 503 }, { status: 503 }))
    await openKaftan()
    press(t('Pictures.takeAway', { place: 2 }))
    fireEvent.click(await screen.findByRole('button', { name: t('Pictures.confirm') }))

    expect(await screen.findByText(t('Pictures.notTakenAway'))).toBeDefined()
    expect(screen.queryByText(t('Pictures.notCertain'))).toBeNull()
    expect(shown()).toEqual(['one', 'two'])
  })

  describe('and whoever leaves while they are on their way', () => {
    const reportsOpen = () => screen.findByRole('heading', { level: 1, name: t('Menu.reports') })
    const question = () => screen.findByRole('alertdialog', { name: t('Form.questionPictures') })

    test('is asked. Who stays sees them arrive, and who leaves sends no more of them', async () => {
      const arrived = answerLater()
      await openKaftan()
      choose(['a.jpg', 'b.jpg', 'c.jpg'])
      const first = await arrived(1)
      chooseReports()
      await question()
      fireEvent.click(screen.getByRole('button', { name: t('Form.stay') }))
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      first.answer(keep('a'))
      const second = await arrived(2)
      await vi.waitFor(() => expect(shown()).toEqual(['one', 'two', 'a']))

      chooseReports()
      await question()
      fireEvent.click(screen.getByRole('button', { name: t('Form.leaveNow') }))
      await reportsOpen()
      second.answer(keep('b'))
      await expect(arrived(3)).rejects.toThrow()
    })

    test('is asked by the browser at a new load', async () => {
      const arrived = answerLater()
      window.history.replaceState(null, '', '/ziwi/products/id-kaftan')
      const router = await openKaftan(createBrowserHistory())
      try {
        expect(browserAsks()).toBe(false)
        choose(['a.jpg'])
        const first = await arrived(1)
        expect(browserAsks()).toBe(true)
        first.answer(keep('a'))
        await vi.waitFor(() => expect(shown()).toEqual(['one', 'two', 'a']))
        expect(browserAsks()).toBe(false)
      } finally {
        router.history.destroy()
      }
    })

    test('goes on by itself once the last one is there, and stays when it was refused', async () => {
      const arrived = answerLater()
      const router = await openKaftan()
      choose(['small.jpg'])
      const first = await arrived(1)
      chooseReports()
      await question()
      first.answer(problem(400, { field: '', code: 'too-small' }))
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(router.state.location.pathname).toBe('/products/id-kaftan')
      expect(refusals()).toEqual([refused('too-small', 'small.jpg')])

      choose(['good.jpg'])
      const second = await arrived(2)
      chooseReports()
      await question()
      second.answer(keep('good'))
      await reportsOpen()
    })
  })
})
