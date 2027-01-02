import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { ProblemDetails, SizeGuide, SizeGuideList, SizeList, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './SizeGuidePage'
import './SizeGuidesPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

// The question before typed work is lost stands in Form.test.tsx.

const list = vi.fn<() => Promise<Response>>()
const save = vi.fn<(route: string, sent: unknown) => Promise<Response>>()

const names = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: given[language] ?? null }))
const cells = (given: Record<string, number | null>) =>
  Object.entries(given).map(([size, millimetres]) => ({ sizeId: `id-${size}`, millimetres }))

const small = { id: 'id-S', version: 1, name: 'S', texts: [] }
const medium = { id: 'id-M', version: 1, name: 'M', texts: [] }
const large = { id: 'id-L', version: 1, name: 'L', texts: [] }

const chest = { id: 'id-chest', texts: names({ ar: 'الصدر', fr: 'Poitrine', en: 'Chest' }) }
const length = { id: 'id-length', texts: names({ ar: 'الطول', fr: 'Longueur', en: 'Length' }) }
const knitwear: SizeGuide = {
  id: 'id-knitwear',
  version: 4,
  texts: names({ ar: 'كنزات', fr: 'Maille', en: 'Knitwear' }),
  measures: [
    { ...chest, measurements: cells({ S: 520, M: 1040 }) },
    { ...length, measurements: cells({ S: 680, M: null }) },
  ],
}
const trousers: SizeGuide = {
  id: 'id-trousers',
  version: 1,
  texts: names({ ar: 'سراويل', fr: 'Pantalons', en: 'Trousers' }),
  // Nobody has written the French name of its measure.
  measures: [{ id: 'id-waist', texts: names({ ar: 'الخصر', en: 'Waist' }), measurements: [] }],
}

const answer = (body: object, status = 200) => Promise.resolve(Response.json(body, { status }))
const answerList = (...sizeGuides: SizeGuide[]) => answer({ sizeGuides, mainLanguage: 'en' } satisfies SizeGuideList)
const noAnswer = () => Promise.reject(new TypeError('Failed to fetch'))
function problem(status: 400 | 409, fields: WrongField[]) {
  const type = status === 400 ? '/problems/wrong-value' : '/problems/refused'
  return answer({ type, title: '', status, detail: '', fields } satisfies ProblemDetails, status)
}

beforeEach(() => {
  list.mockImplementation(() => answerList(trousers, knitwear))
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/admin/ziwi/sizes') return answer({ sizes: [small, medium, large] } satisfies SizeList)
    const route = pathname.replace('/api/admin/ziwi/size-guides', '')
    return request.method === 'GET' ? list() : save(`${request.method} ${route}`, await request.json())
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  list.mockReset()
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the size guides in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const nameOf = ({ texts }: Pick<SizeGuide, 'texts'>) => texts.find(({ language }) => language === reader)!.name!
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const button = (name: string) => screen.queryByRole('button', { name })
  const press = (name: string) => fireEvent.click(button(name)!)
  const link = (name: string) => within(screen.getByRole('main')).getByRole('link', { name })
  const change = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
  /** The name of the guide, or of the measure at this place, in one language. */
  const nameField = (language: Language, place?: number) =>
    within(
      screen.getByRole('group', { name: place ? t('Measures.measure', { place }) : t('Product.name') }),
    ).getByRole<HTMLInputElement>('textbox', { name: languages[language].name })
  /** The field in the row of this size and the column of this measure. */
  const number = (size: string, measure: string, description?: string) =>
    screen.getByRole<HTMLInputElement>('textbox', { name: `${size} ${measure}`, description })
  /** The whole table: what stands in each row. */
  const numbers = () =>
    screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => [
        within(row).getByRole('rowheader').textContent,
        ...within(row)
          .getAllByRole<HTMLInputElement>('textbox')
          .map(({ value }) => value),
      ])
  const columns = () => screen.getAllByRole('columnheader').map(({ textContent }) => textContent)
  const tick = (size: string) => fireEvent.click(screen.getByRole('checkbox', { name: size }))

  function open(address: string) {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    return router
  }
  async function openKnitwear() {
    open('/content/size-guides/id-knitwear')
    await screen.findByRole('table')
  }

  test('open from Content, the newest first, and say in which languages a text is missing', async () => {
    open('/content')
    await title(t('Menu.content'))
    fireEvent.click(link(t('SizeGuides.title')))
    await title(t('SizeGuides.title'))
    await screen.findByRole('link', { name: nameOf(trousers) })
    const rows = within(screen.getByRole('main')).getAllByRole('listitem')
    expect(rows.map(({ textContent }) => textContent)).toEqual([
      `${nameOf(trousers)}${t('Products.missingTexts')}Français`,
      nameOf(knitwear),
    ])

    fireEvent.click(link(nameOf(knitwear)))
    await title(nameOf(knitwear))
    fireEvent.click(link(t('SizeGuides.title')))
    await title(t('SizeGuides.title'))
    fireEvent.click(link(t('Menu.content')))
    await title(t('Menu.content'))
  })

  test('show the table of a guide in centimetres, with half ones', async () => {
    await openKnitwear()
    expect(columns()).toEqual([t('Products.size'), nameOf(chest), nameOf(length)])
    expect(numbers()).toEqual([
      ['S', '52', '68'],
      ['M', '104', ''],
    ])
  })

  test('send the whole table: a half centimetre, an emptied cell, a new size and a new measure in its place', async () => {
    const kept: SizeGuide = { ...knitwear, version: 5 }
    save.mockImplementation(() => answer(kept))
    await openKnitwear()

    change(number('S', nameOf(chest)), reader === 'fr' ? '52,5' : '52.5')
    change(number('S', nameOf(length)), ' ')
    // The sizes stand in the order of the shared list, in whatever order they are ticked.
    tick('L')
    change(number('L', nameOf(chest)), '١١٢٫٥')
    press(t('Measures.add'))
    expect(document.activeElement).toBe(nameField('en', 3))
    expect(columns().at(-1)).toBe(t('Measures.measure', { place: 3 }))
    change(nameField('en', 3), 'Sleeve')
    expect(columns().at(-1)).toBe('Sleeve')
    change(number('M', 'Sleeve'), '64')
    press(t('Measures.up', { place: 3 }))
    expect(columns()).toEqual([t('Products.size'), nameOf(chest), 'Sleeve', nameOf(length)])
    press(t('Form.save'))

    await screen.findByText(t('Form.saved'))
    expect(save.mock.calls).toEqual([
      [
        'PUT /id-knitwear',
        {
          version: 4,
          texts: knitwear.texts,
          measures: [
            { ...chest, measurements: cells({ S: 525, M: 1040, L: 1125 }) },
            { texts: names({ en: 'Sleeve' }), measurements: cells({ S: null, M: 640, L: null }) },
            { ...length, measurements: cells({ S: null, M: null, L: null }) },
          ],
        },
      ],
    ])
    // What the API kept, not what was typed.
    expect(numbers()).toEqual([
      ['S', '52', '68'],
      ['M', '104', ''],
    ])
  })

  test('take back a size and a measure that are new, and neither of them once it is saved', async () => {
    await openKnitwear()
    tick('L')
    tick('L')
    press(t('Measures.add'))
    press(t('Measures.remove', { place: 3 }))
    expect(button(t('Measures.remove', { place: 2 }))).toBeNull()
    const saved = screen.getByRole<HTMLInputElement>('checkbox', { name: 'S', description: t('SizeGuides.saved') })
    fireEvent.click(saved)
    expect(saved.checked).toBe(true)

    expect(numbers()).toEqual([
      ['S', '52', '68'],
      ['M', '104', ''],
    ])
  })

  test('mark a number that nobody can read, say how to write one, and keep what was typed', async () => {
    const example = reader === 'fr' ? '52,5' : '52.5'
    const how = t('SizeGuides.notANumber', { example })
    save.mockImplementation(() =>
      problem(400, [{ field: '/measures/1/measurements/0/millimetres', code: 'too-small' }]),
    )
    await openKnitwear()
    change(number('S', nameOf(length)), 'about 68')
    press(t('Form.save'))

    await screen.findByText(t('Form.refused'))
    // It is not sent as an empty cell, which the API would keep.
    expect(save.mock.lastCall![1]).toMatchObject({ measures: [{}, { measurements: cells({ S: 0, M: null }) }] })
    const wrong = number('S', nameOf(length), how)
    expect([wrong.value, wrong.ariaInvalid]).toEqual(['about 68', 'true'])
    expect(document.activeElement).toBe(wrong)
    expect(number('S', nameOf(chest)).ariaInvalid).toBe('false')

    // The reason goes with its measure to another place, and away when the number is changed.
    press(t('Measures.up', { place: 2 }))
    expect(number('S', nameOf(length), how).ariaInvalid).toBe('true')
    change(number('S', nameOf(length)), '68')
    expect(screen.queryByText(how)).toBeNull()
  })

  test('put the reason beside the name of a guide and of a measure', async () => {
    save.mockImplementation(() =>
      problem(400, [
        { field: '/texts/2/name', code: 'missing' },
        { field: '/measures/0/texts/2/name', code: 'not-valid' },
      ]),
    )
    await openKnitwear()
    change(nameField('en'), '')
    change(nameField('en', 1), '–')
    press(t('Form.save'))

    await screen.findByText(t('Form.refused'))
    expect(document.activeElement).toBe(nameField('en'))
    expect(screen.getByText(t('FieldCode.missing'))).toBeDefined()
    expect(screen.getByText(t('Form.notAName'))).toBeDefined()
    expect([nameField('en', 1).ariaInvalid, nameField('fr', 1).ariaInvalid]).toEqual(['true', 'false'])
  })

  test('say that somebody else saved the guide, and open the new one when asked', async () => {
    save.mockImplementation(() => problem(409, [{ field: '/version', code: 'changed' }]))
    await openKnitwear()
    change(number('M', nameOf(length)), '70')
    press(t('Form.save'))
    await screen.findByText(t('Form.changed'))
    expect(number('M', nameOf(length)).value).toBe('70')

    const [first, second] = knitwear.measures as [SizeGuide['measures'][number], SizeGuide['measures'][number]]
    const theirs = { ...second, measurements: cells({ S: 680, M: 715 }) }
    list.mockImplementation(() => answerList({ ...knitwear, version: 5, measures: [first, theirs] }))
    press(t('Form.openNew'))
    await screen.findByDisplayValue(reader === 'fr' ? '71,5' : '71.5')
  })

  test('keep a new guide with its name alone, then open its page and list it first', async () => {
    const kept: SizeGuide = { id: 'id-new', version: 1, texts: names({ en: 'Dresses' }), measures: [] }
    save.mockImplementation(() => {
      list.mockImplementation(() => answerList(kept, trousers, knitwear))
      return answer(kept, 201)
    })
    const router = open('/content/size-guides')
    await title(t('SizeGuides.title'))
    fireEvent.click(await screen.findByRole('link', { name: t('SizeGuides.add') }))
    await title(t('SizeGuides.new'))
    await screen.findByRole('group', { name: t('Measures.title') })
    // Nothing complains yet, and without a measure there is nothing to tick a size for.
    expect(screen.queryByText(t('Product.missing'))).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()

    change(nameField('en'), 'Dresses')
    press(t('Form.save'))
    const heading = await title('Dresses')
    await vi.waitFor(() => expect(document.activeElement).toBe(heading))
    expect(save.mock.calls).toEqual([['POST ', { texts: names({ en: 'Dresses' }), measures: [] }]])
    expect(router.state.location.pathname).toBe('/content/size-guides/id-new')

    fireEvent.click(link(t('SizeGuides.title')))
    await title(t('SizeGuides.title'))
    expect(within(screen.getByRole('main')).getAllByRole('listitem')[0]!.textContent).toContain('Dresses')
  })

  test('say that there is none yet, that the list did not come, and that a guide is not there', async () => {
    list.mockImplementation(noAnswer)
    open('/content/size-guides')
    await screen.findByText(t('List.failed'))
    list.mockImplementation(() => answerList())
    press(t('List.tryAgain'))
    await screen.findByText(t('SizeGuides.empty'))
    cleanup()

    open('/content/size-guides/id-nobody')
    await title(t('Page.notFound'))
  })

  test('keep what was saved when an answer from before the save comes late', async () => {
    const renamed = { ...knitwear, version: 5, texts: names({ ar: 'جديد', fr: 'Nouveau', en: 'New' }) }
    save.mockImplementation(() => answer(renamed))
    await openKnitwear()
    change(nameField('en'), 'New')
    let arrive = () => {}
    list.mockImplementation(
      () => new Promise((done) => (arrive = () => void answerList(trousers, knitwear).then(done))),
    )
    // Whoever comes back to the page makes it ask again.
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    await vi.waitFor(() => expect(list).toHaveBeenCalledTimes(2))
    press(t('Form.save'))
    await title(nameOf(renamed))

    act(() => arrive())
    await expect(title(nameOf(knitwear))).rejects.toThrow()
    expect(nameField('en').value).toBe('New')
  })
})
