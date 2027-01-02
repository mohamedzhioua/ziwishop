import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { Category, CategoryList, ProblemDetails, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './CategoriesPage'
import './CategoryPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const list = vi.fn<() => Promise<Response>>()
const save = vi.fn<(route: string, sent: unknown) => Promise<Response>>()

/** The names in all three languages, in the order of the API. What is not given is missing. */
const names = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: given[language] ?? null }))
const category = (name: string, version: number, parent?: Category, texts = names({ en: name })): Category => ({
  id: `id-${parent ? `${parent.address}-` : ''}${name.toLowerCase()}`,
  version,
  parentId: parent?.id ?? null,
  address: `${parent ? `${parent.address}-` : ''}${name.toLowerCase()}`,
  texts,
})
const women = category('Women', 1, undefined, names({ ar: 'نساء', fr: 'Femme', en: 'Women' }))
const dresses = category('Dresses', 4, women)
const summer = category('Summer', 1, dresses)
const shirts = category('Shirts', 2, women)
const girls = category('Girls', 1)
const girlsDresses = category('Dresses', 1, girls)
const tree = [women, dresses, summer, shirts, girls, girlsDresses]

const answer = (...categories: Category[]) =>
  Promise.resolve(Response.json({ categories, mainLanguage: 'en' } satisfies CategoryList))
function problem(status: 400 | 409, fields: WrongField[]) {
  const type = status === 400 ? '/problems/wrong-value' : '/problems/refused'
  return Promise.resolve(
    Response.json({ type, title: '', status, detail: '', fields } satisfies ProblemDetails, { status }),
  )
}

beforeEach(() => {
  list.mockImplementation(() => answer(...tree))
  vi.stubGlobal('fetch', async (request: Request) => {
    const route = new URL(request.url).pathname.replace('/api/admin/ziwi/categories', '')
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

describe.each(Object.keys(languages) as Language[])('the categories in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const womenName = { ar: 'نساء', fr: 'Femme', en: 'Women' }[reader]
  const main = () => within(screen.getByRole('main'))
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const button = (name: string) => screen.queryByRole('button', { name })
  function press(name: string) {
    button(name)!.focus()
    fireEvent.click(button(name)!)
  }
  /** The names in one list, each with the list that stands under it: that is how a screen reader hears the tree. */
  const heard = (list: Element): unknown[] =>
    [...list.children].map((row) => {
      const [name, below] = [row.querySelector('a')!.textContent, row.querySelector('ol')]
      return below ? [name, heard(below)] : name
    })
  const shown = () => heard(main().getAllByRole('list')[0]!)

  async function open(address = '/content/categories') {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    await screen.findByRole('heading', { level: 1 })
    return router
  }
  async function openTree() {
    const router = await open()
    await screen.findByRole('link', { name: womenName })
    return router
  }

  test('open from Content as lists inside lists, say which names are missing, and lead back', async () => {
    await open('/content')
    expect(screen.getByText(t('Page.rest', { step: 6 }))).toBeDefined()
    fireEvent.click(main().getByRole('link', { name: t('Categories.title') }))
    await title(t('Categories.title'))
    await screen.findByRole('link', { name: womenName })

    expect(shown()).toEqual([
      [womenName, [['Dresses', ['Summer']], 'Shirts']],
      ['Girls', ['Dresses']],
    ])
    const row = (name: string) => main().getAllByRole('link', { name })[0]!.closest('li')!
    expect(row(womenName).firstElementChild!.textContent).not.toContain(t('Products.missingTexts'))
    expect(row('Shirts').textContent).toContain(`${t('Products.missingTexts')}العربيةFrançais`)
    expect(button(t('Form.save'))).toBeNull()

    fireEvent.click(main().getByRole('link', { name: t('Menu.content') }))
    await title(t('Menu.content'))
  })

  test('change their order inside one level. What stands under one goes with it, and so does the keyboard', async () => {
    const kept = [{ ...girls, version: 2 }, girlsDresses, { ...women, version: 2 }, ...tree.slice(1, 4)]
    save.mockImplementation(() => answer(...kept))
    await openTree()
    const under = (name: string) => `${womenName} › ${name}`
    // The first one of a level goes no higher, and the last one no lower.
    for (const name of [t('Categories.up', { name: womenName }), t('Categories.down', { name: 'Girls' })]) {
      expect(button(name)!.ariaDisabled).toBe('true')
      press(name)
    }
    expect(button(t('Categories.down', { name: under('Dresses › Summer') }))!.ariaDisabled).toBe('true')
    expect(button(t('Form.save'))).toBeNull()

    press(t('Categories.down', { name: under('Dresses') }))
    expect(document.activeElement).toBe(button(t('Categories.down', { name: under('Dresses') })))
    press(t('Categories.up', { name: 'Girls' }))
    expect(document.activeElement).toBe(button(t('Categories.up', { name: 'Girls' })))
    expect(shown()).toEqual([
      ['Girls', ['Dresses']],
      [womenName, ['Shirts', ['Dresses', ['Summer']]]],
    ])

    // Put back to where it was, it is no change any more.
    press(t('Categories.up', { name: under('Dresses') }))
    press(t('Form.save'))
    await screen.findByText(t('Form.saved'))
    const [[route, sent]] = save.mock.calls as [[string, { categories: Pick<Category, 'id' | 'version'>[] }]]
    expect(route).toBe('PUT ')
    // Only the order inside a level counts, so each level is looked at by itself.
    const level = (...of: Category[]) => sent.categories.filter(({ id }) => of.some((one) => one.id === id))
    const as = (...of: Category[]) => of.map(({ id, version }) => ({ id, version }))
    expect(sent.categories).toHaveLength(tree.length)
    expect(level(women, girls)).toEqual(as(girls, women))
    expect(level(dresses, shirts)).toEqual(as(dresses, shirts))
    expect(shown()).toEqual([
      ['Girls', ['Dresses']],
      [womenName, [['Dresses', ['Summer']], 'Shirts']],
    ])
    expect(button(t('Form.save'))).toBeNull()
  })

  test('say that somebody else changed them, keep the order that was chosen, and open the new one when asked', async () => {
    save.mockImplementation(() => problem(409, [{ field: '/categories', code: 'changed' }]))
    await openTree()
    press(t('Categories.down', { name: womenName }))
    press(t('Form.save'))
    const changed = await screen.findByText(t('Form.changed'))
    expect(document.activeElement).toBe(changed)
    expect(shown()).toEqual([
      ['Girls', ['Dresses']],
      [womenName, [['Dresses', ['Summer']], 'Shirts']],
    ])

    list.mockImplementation(() => answer(women, girls, category('Boys', 1)))
    press(t('Form.openNew'))
    await screen.findByRole('link', { name: 'Boys' })
    expect(shown()).toEqual([womenName, 'Girls', 'Boys'])
  })

  test('say what to do first when there are none yet', async () => {
    list.mockImplementation(() => answer())
    await open()
    expect(await screen.findByText(t('Categories.empty'))).toBeDefined()
    expect(main().queryByRole('list')).toBeNull()
    const add = main().getByRole<HTMLAnchorElement>('link', { name: t('Categories.add') })
    expect(add.pathname).toBe('/ziwi/content/categories/new')
  })

  describe('on the page of one', () => {
    const fields = () =>
      within(screen.getByRole('group', { name: t('Product.name') })).getAllByRole<HTMLInputElement>('textbox')
    const field = (language: Language) => fields().find(({ lang }) => lang === language)!
    const type = (language: Language, value: string) => fireEvent.change(field(language), { target: { value } })
    const place = (description?: string) =>
      screen.getByRole<HTMLSelectElement>('combobox', { name: t('Categories.under'), description })
    const choose = ({ id }: Pick<Category, 'id'>) => fireEvent.change(place(), { target: { value: id } })
    const places = () => [...place().options].map(({ text }) => text)

    test('has its names, the main one first, and where it stands. It says that none can be deleted', async () => {
      await openTree()
      fireEvent.click(main().getAllByRole('link', { name: 'Dresses' })[0]!)
      await title('Dresses')
      expect(fields().map(({ lang, dir, value }) => [lang, dir, value])).toEqual([
        ['en', 'ltr', 'Dresses'],
        ['ar', 'rtl', ''],
        ['fr', 'ltr', ''],
      ])
      expect(screen.getAllByText(t('Product.missing'))).toHaveLength(2)
      expect(place(t('Categories.levels')).selectedOptions[0]!.text).toBe(womenName)
      expect(screen.getByText(t('Categories.notDeleted'))).toBeDefined()
      expect(button(t('Form.save'))).toBeNull()

      fireEvent.click(main().getByRole('link', { name: t('Categories.title') }))
      await title(t('Categories.title'))
    })

    test('offers only the places where it can stand, each with those above it', async () => {
      const router = await openTree()
      const placesOf = async ({ id }: Category) => {
        await act(() => router.navigate({ to: '/content/categories/$id', params: { id } }))
        await screen.findByRole('group', { name: t('Product.name') })
        return places()
      }
      const top = t('Categories.top')
      // Nothing stands under it.
      expect(await placesOf(shirts)).toEqual([top, womenName, `${womenName} › Dresses`, 'Girls', 'Girls › Dresses'])
      // One level stands under it, so it can only stand on the second one. Two levels: only at the top.
      expect(await placesOf(dresses)).toEqual([top, womenName, 'Girls'])
      expect(await placesOf(girls)).toEqual([top, womenName])
      expect(await placesOf(women)).toEqual([top])
    })

    test('sends all of it with its version, shows what was kept, and the tree then has it in its new place', async () => {
      const moved = { ...shirts, version: 3, parentId: girls.id, texts: names({ fr: 'Chemises', en: 'Shirts' }) }
      save.mockImplementation(() => Promise.resolve(Response.json(moved)))
      await openTree()
      fireEvent.click(screen.getByRole('link', { name: 'Shirts' }))
      await title('Shirts')
      type('fr', ' Chemises ')
      choose(girls)
      list.mockImplementation(() => answer(women, dresses, summer, girls, girlsDresses, moved))
      press(t('Form.save'))

      await screen.findByText(t('Form.saved'))
      const sent = { version: 2, parentId: girls.id, texts: names({ fr: ' Chemises ', en: 'Shirts' }) }
      expect(save.mock.calls).toEqual([[`PUT /${shirts.id}`, sent]])
      expect(field('fr').value).toBe('Chemises')
      expect(place().selectedOptions[0]!.text).toBe('Girls')

      fireEvent.click(main().getByRole('link', { name: t('Categories.title') }))
      await title(t('Categories.title'))
      const name = reader === 'fr' ? 'Chemises' : 'Shirts'
      await vi.waitFor(() =>
        expect(shown()).toEqual([
          [womenName, [['Dresses', ['Summer']]]],
          ['Girls', ['Dresses', name]],
        ]),
      )
    })

    test('puts each reason beside its field, and it goes when that field is changed', async () => {
      save.mockImplementation(() =>
        problem(400, [
          { field: '/parentId', code: 'not-valid' },
          { field: '/texts/2/name', code: 'missing' },
        ]),
      )
      await open(`/content/categories/${dresses.id}`)
      await screen.findByRole('group', { name: t('Product.name') })
      type('en', '')
      choose(girls)
      press(t('Form.save'))
      await screen.findByText(t('Form.refused'))
      expect(document.activeElement).toBe(field('en'))
      const wrong = place(`${t('Categories.levels')} ${t('Categories.noPlace')}`)
      expect([wrong.ariaInvalid, field('en').ariaInvalid]).toEqual(['true', 'true'])

      type('en', 'Gowns')
      expect(field('en').ariaInvalid).toBe('false')
      expect(wrong.ariaInvalid).toBe('true')
      choose({ id: '' })
      expect(place().ariaInvalid).toBe('false')
      expect(screen.queryByText(t('Categories.noPlace'))).toBeNull()
    })

    test('shows the tree as it is now when the place is refused, because somebody else has moved that one', async () => {
      save.mockImplementation(() => problem(409, [{ field: '/parentId', code: 'not-valid' }]))
      await open(`/content/categories/${shirts.id}`)
      await screen.findByRole('group', { name: t('Product.name') })
      choose(girlsDresses)
      const moved = { ...girlsDresses, version: 2, parentId: dresses.id }
      list.mockImplementation(() => answer(women, dresses, summer, moved, shirts, girls))
      press(t('Form.save'))
      await screen.findByText(t('Form.refused'))
      const wrong = place(`${t('Categories.levels')} ${t('Categories.noPlace')}`)
      await vi.waitFor(() => expect(wrong.selectedOptions[0]!.text).toBe(`${womenName} › Dresses › Dresses`))
      expect(document.activeElement).toBe(wrong)
      expect(places()).toEqual([
        t('Categories.top'),
        womenName,
        `${womenName} › Dresses`,
        `${womenName} › Dresses › Dresses`,
        'Girls',
      ])
    })

    test('keeps a new one under the place that was chosen, and opens its page', async () => {
      const coats = { ...category('Coats', 1, girls), texts: names({ en: 'Coats' }) }
      save.mockImplementation(() => Promise.resolve(Response.json(coats, { status: 201 })))
      const router = await openTree()
      fireEvent.click(main().getByRole('link', { name: t('Categories.add') }))
      await title(t('Categories.new'))
      // Nobody has typed yet, so it does not complain.
      expect(screen.queryByText(t('Product.missing'))).toBeNull()
      expect(place().selectedOptions[0]!.text).toBe(t('Categories.top'))
      expect(places()).toEqual([
        t('Categories.top'),
        womenName,
        `${womenName} › Dresses`,
        `${womenName} › Shirts`,
        'Girls',
        'Girls › Dresses',
      ])
      type('en', 'Coats')
      choose(girls)
      list.mockImplementation(() => answer(...tree, coats))
      press(t('Form.save'))

      const opened = await title('Coats')
      expect(save.mock.calls).toEqual([['POST ', { parentId: girls.id, texts: names({ en: 'Coats' }) }]])
      expect(router.state.location.pathname).toBe(`/content/categories/${coats.id}`)
      await vi.waitFor(() => expect(document.activeElement).toBe(opened))
      // The empty form is not behind it.
      act(() => router.history.back())
      await title(t('Categories.title'))
    })

    test('says that there is no such page when none has the id in the address', async () => {
      await open('/content/categories/id-nobody')
      await title(t('Page.notFound'))
    })
  })
})
