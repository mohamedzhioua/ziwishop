import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { Collection, CollectionList, ProblemDetails, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads these pages when they open. Loaded here, that costs the first test no time on a busy computer.
import './CollectionPage'
import './CollectionsPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const list = vi.fn<() => Promise<Response>>()
const save = vi.fn<(route: string, sent: unknown) => Promise<Response>>()

/** The names in all three languages, in the order of the API. What is not given is missing. */
const names = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: given[language] ?? null }))
const collection = (name: string, version: number, texts = names({ en: name })): Collection => ({
  id: `id-${name.toLowerCase()}`,
  version,
  address: name.toLowerCase(),
  texts,
})
const summer = collection('Summer', 1, names({ ar: 'الصيف', fr: 'Été', en: 'Summer' }))
const gifts = collection('Gifts', 4)
const party = collection('Party', 2)

const answer = (...collections: Collection[]) =>
  Promise.resolve(Response.json({ collections, mainLanguage: 'en' } satisfies CollectionList))
function problem(status: 400 | 409, fields: WrongField[]) {
  const type = status === 400 ? '/problems/wrong-value' : '/problems/refused'
  return Promise.resolve(
    Response.json({ type, title: '', status, detail: '', fields } satisfies ProblemDetails, { status }),
  )
}

beforeEach(() => {
  list.mockImplementation(() => answer(summer, gifts, party))
  vi.stubGlobal('fetch', async (request: Request) => {
    const route = new URL(request.url).pathname.replace('/api/admin/ziwi/collections', '')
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

describe.each(Object.keys(languages) as Language[])('the collections in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const summerName = { ar: 'الصيف', fr: 'Été', en: 'Summer' }[reader]
  const main = () => within(screen.getByRole('main'))
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const button = (name: string) => screen.queryByRole('button', { name })
  function press(name: string) {
    button(name)!.focus()
    fireEvent.click(button(name)!)
  }
  const rows = () => main().getAllByRole('listitem')
  const shown = () => rows().map((row) => row.querySelector('a')!.textContent)

  async function open(address = '/content/collections') {
    rememberLanguage(reader)
    const router = createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))
    render(<RouterProvider router={router} />)
    await screen.findByRole('heading', { level: 1 })
    return router
  }
  async function openList() {
    const router = await open()
    await screen.findByRole('link', { name: summerName })
    return router
  }

  test('open from Content as one list, say which names are missing, and lead back', async () => {
    await open('/content')
    fireEvent.click(main().getByRole('link', { name: t('Collections.title') }))
    await title(t('Collections.title'))
    await screen.findByRole('link', { name: summerName })

    expect(shown()).toEqual([summerName, 'Gifts', 'Party'])
    expect(rows()[0]!.textContent).not.toContain(t('Products.missingTexts'))
    expect(rows()[1]!.textContent).toContain(`${t('Products.missingTexts')}العربيةFrançais`)
    expect(button(t('Form.save'))).toBeNull()

    fireEvent.click(main().getByRole('link', { name: t('Menu.content') }))
    await title(t('Menu.content'))
  })

  test('change their order, and the keyboard goes with the one that moves', async () => {
    save.mockImplementation(() => answer({ ...gifts, version: 5 }, { ...summer, version: 2 }, party))
    await openList()
    expect(button(t('Collections.up', { name: summerName }))!.ariaDisabled).toBe('true')
    expect(button(t('Collections.down', { name: 'Party' }))!.ariaDisabled).toBe('true')

    press(t('Collections.down', { name: summerName }))
    expect(document.activeElement).toBe(button(t('Collections.down', { name: summerName })))
    expect(shown()).toEqual(['Gifts', summerName, 'Party'])
    press(t('Form.save'))
    await screen.findByText(t('Form.saved'))
    const collections = [gifts, summer, party].map(({ id, version }) => ({ id, version }))
    expect(save.mock.calls).toEqual([['PUT ', { collections }]])
    expect(shown()).toEqual(['Gifts', summerName, 'Party'])
    expect(button(t('Form.save'))).toBeNull()
  })

  test('say that somebody else changed them, keep the order that was chosen, and open the new one when asked', async () => {
    save.mockImplementation(() => problem(409, [{ field: '/collections', code: 'changed' }]))
    await openList()
    press(t('Collections.up', { name: 'Party' }))
    press(t('Form.save'))
    const changed = await screen.findByText(t('Form.changed'))
    expect(document.activeElement).toBe(changed)
    expect(shown()).toEqual([summerName, 'Party', 'Gifts'])

    list.mockImplementation(() => answer(summer, collection('Beach', 1)))
    press(t('Form.openNew'))
    await screen.findByRole('link', { name: 'Beach' })
    expect(shown()).toEqual([summerName, 'Beach'])
  })

  test('say what to do first when there are none yet', async () => {
    list.mockImplementation(() => answer())
    await open()
    expect(await screen.findByText(t('Collections.empty'))).toBeDefined()
    expect(main().queryByRole('list')).toBeNull()
    const add = main().getByRole<HTMLAnchorElement>('link', { name: t('Collections.add') })
    expect(add.pathname).toBe('/ziwi/content/collections/new')
  })

  describe('on the page of one', () => {
    const fields = () =>
      within(screen.getByRole('group', { name: t('Product.name') })).getAllByRole<HTMLInputElement>('textbox')
    const field = (language: Language) => fields().find(({ lang }) => lang === language)!
    const type = (language: Language, value: string) => fireEvent.change(field(language), { target: { value } })
    const address = () => within(screen.getByRole('region', { name: t('Collections.address') }))

    test('has its names, the main one first, and its address in the shop. It says that none can be deleted', async () => {
      await openList()
      fireEvent.click(main().getByRole('link', { name: 'Gifts' }))
      await title('Gifts')
      expect(fields().map(({ lang, dir, value }) => [lang, dir, value])).toEqual([
        ['en', 'ltr', 'Gifts'],
        ['ar', 'rtl', ''],
        ['fr', 'ltr', ''],
      ])
      expect(screen.getAllByText(t('Product.missing'))).toHaveLength(2)
      expect(address().getByText('/collections/gifts').dir).toBe('ltr')
      const part = screen.getByRole('region', { name: t('Collections.address') })
      expect(part.textContent).toContain(t('Collections.aboutAddress'))
      expect(screen.getByText(t('Collections.notDeleted'))).toBeDefined()
      expect(button(t('Form.save'))).toBeNull()
    })

    test('sends all of it with its version, and the list then has its new name', async () => {
      const kept = { ...gifts, version: 5, texts: names({ ar: 'هدايا', fr: 'Cadeaux', en: 'Presents' }) }
      save.mockImplementation(() => Promise.resolve(Response.json(kept)))
      await openList()
      fireEvent.click(main().getByRole('link', { name: 'Gifts' }))
      await title('Gifts')
      type('ar', 'هدايا')
      type('fr', ' Cadeaux ')
      type('en', 'Presents')
      list.mockImplementation(() => answer(summer, kept, party))
      press(t('Form.save'))

      await screen.findByText(t('Form.saved'))
      const texts = names({ ar: 'هدايا', fr: ' Cadeaux ', en: 'Presents' })
      expect(save.mock.calls).toEqual([[`PUT /${gifts.id}`, { version: 4, texts }]])
      expect(field('fr').value).toBe('Cadeaux')
      expect(address().getByText('/collections/gifts')).toBeDefined()

      const name = kept.texts.find(({ language }) => language === reader)!.name!
      await title(name)
      fireEvent.click(main().getByRole('link', { name: t('Collections.title') }))
      await title(t('Collections.title'))
      await vi.waitFor(() => expect(shown()).toEqual([summerName, name, 'Party']))
    })

    test('puts a reason beside its field, and it goes when that field is changed', async () => {
      save.mockImplementation(() => problem(400, [{ field: '/texts/2/name', code: 'missing' }]))
      await open(`/content/collections/${gifts.id}`)
      await screen.findByRole('group', { name: t('Product.name') })
      type('en', '')
      press(t('Form.save'))
      await screen.findByText(t('Form.refused'))
      expect(document.activeElement).toBe(field('en'))
      expect(field('en').ariaInvalid).toBe('true')
      type('en', 'Presents')
      expect(field('en').ariaInvalid).toBe('false')
    })

    test('keeps a new one as the last of the list, and opens its page with its address', async () => {
      const beach = collection('Beach', 1)
      save.mockImplementation(() => Promise.resolve(Response.json(beach, { status: 201 })))
      const router = await openList()
      fireEvent.click(main().getByRole('link', { name: t('Collections.add') }))
      await title(t('Collections.new'))
      // Nobody has typed yet, so it does not complain, and it has no address.
      expect(screen.queryByText(t('Product.missing'))).toBeNull()
      expect(screen.queryByRole('region', { name: t('Collections.address') })).toBeNull()
      type('en', 'Beach')
      list.mockImplementation(() => answer(summer, gifts, party, beach))
      press(t('Form.save'))

      const opened = await title('Beach')
      expect(save.mock.calls).toEqual([['POST ', { texts: names({ en: 'Beach' }) }]])
      expect(router.state.location.pathname).toBe(`/content/collections/${beach.id}`)
      expect(address().getByText('/collections/beach')).toBeDefined()
      await vi.waitFor(() => expect(document.activeElement).toBe(opened))
      // The empty form is not behind it.
      act(() => router.history.back())
      await title(t('Collections.title'))
      await vi.waitFor(() => expect(shown()).toEqual([summerName, 'Gifts', 'Party', 'Beach']))
    })

    test('says that there is no such page when none has the id in the address', async () => {
      await open('/content/collections/id-nobody')
      await title(t('Page.notFound'))
    })
  })
})
