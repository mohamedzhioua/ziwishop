// What stands first in the address: nothing, a shop that is there, or anything else.
import { act, cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
import { Start } from './Start'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const ask = vi.fn<(path: string) => Response | Promise<Response>>()
const answerShops = (...addresses: string[]) =>
  ask.mockImplementation(() => Response.json({ shops: addresses.map((address) => ({ address })) }))

beforeEach(() => {
  vi.stubGlobal('fetch', async (input: RequestInfo) => await ask(new URL(new Request(input).url).pathname))
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  ask.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('in %s', (language) => {
  const t = createTranslator({ locale: language, messages: languages[language].texts })
  const title = (name: string) => screen.findByRole('heading', { level: 1, name })
  const links = () => screen.queryAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])

  function open(address: string) {
    rememberLanguage(language)
    window.history.replaceState(null, '', window.location.origin + address)
    render(<Start />)
  }

  test('without a shop all of them stand there, each with the way to it, also when it is the only one', async () => {
    for (const shops of [['ziwi', 'other'], ['ziwi']]) {
      answerShops(...shops)
      open('/')
      await title(t('Shops.title'))
      await screen.findByRole('link', { name: 'ziwi' })
      expect(links()).toEqual(shops.map((shop) => [shop, `/${shop}`]))
      expect(screen.queryByRole('navigation')).toBeNull()
      expect(document.title).toBe(t('Shell.title'))
      cleanup()
    }
  })

  test('the list says that it waits, that there is no shop yet, and that it could not be loaded', async () => {
    let arrive: (answer: Response) => void = () => {}
    ask.mockReturnValue(new Promise((resolve) => (arrive = resolve)))
    open('/')
    expect(screen.getByRole('status').textContent).toBe(t('List.loading'))
    act(() => arrive(Response.json({ shops: [] })))
    expect(await screen.findByText(t('Shops.none'))).toBeDefined()
    cleanup()

    ask.mockRejectedValue(new TypeError('Failed to fetch'))
    open('/')
    expect(await screen.findByText(t('List.failed'))).toBeDefined()
    answerShops('ziwi')
    fireEvent.click(screen.getByRole('button', { name: t('List.tryAgain') }))
    expect(await screen.findByRole('link', { name: 'ziwi' })).toBeDefined()
    expect(screen.queryByRole('button', { name: t('List.tryAgain') })).toBeNull()
  })

  test.each([
    ['another word', '/nobody/orders'],
    ['a page without its shop', '/orders'],
    ['capitals', '/ZIWI/orders'],
    ['a letter written in another way', '/%7Aiwi/orders'],
    ['a letter that is cut off', '/%E0%A4/orders'],
    ['nothing between two strokes', '//ziwi/orders'],
  ])('%s leads to no shop, and names none', async (_, address) => {
    answerShops('ziwi', 'other')
    open(address)
    await title(t('Page.notFound'))
    expect(screen.getByRole('status').textContent).toBe(t('Shops.unknown'))
    expect(links()).toEqual([[t('Shell.allShops'), '/']])
    expect(document.title).toBe(t('Shell.title'))
    expect(ask.mock.calls).toEqual([['/api/admin/shops']])
  })

  test('a shop that is there opens the page behind it, and every page names it and leads to the others', async () => {
    answerShops('other', 'ziwi')
    open('/ziwi/reports')
    await title(t('Menu.reports'))
    expect(document.title).toBe(`ziwi | ${t('Shell.title')}`)
    // At the top of the menu, and on a phone in the bar.
    for (const part of [screen.getByRole('banner'), document.getElementById('menu')!]) {
      expect(within(part).getByText('ziwi').parentElement!.textContent).toBe(`${t('Shell.shop')} ziwi`)
    }
    expect(screen.getByRole('link', { name: t('Shell.allShops') }).getAttribute('href')).toBe('/')
    const menu = within(screen.getByRole('navigation', { name: t('Shell.menu') })).getAllByRole<HTMLAnchorElement>(
      'link',
    )
    expect(menu.map(({ pathname }) => pathname.split('/')[1])).toEqual(menu.map(() => 'ziwi'))

    fireEvent.click(screen.getByRole('link', { name: t('Menu.discounts') }))
    await title(t('Menu.discounts'))
    expect(window.location.pathname).toBe('/ziwi/discounts')

    // What is open stays open, whatever becomes of the list: somebody may be typing there.
    answerShops()
    act(() => void window.dispatchEvent(new Event('visibilitychange')))
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(ask.mock.calls).toEqual([['/api/admin/shops']])
    await title(t('Menu.discounts'))
  })

  test('as long as nobody knows whether the shop is there, no page of it opens', async () => {
    ask.mockRejectedValue(new TypeError('Failed to fetch'))
    open('/ziwi/reports')
    expect(await screen.findByText(t('Page.failed'))).toBeDefined()
    expect(links()).toEqual([])
    answerShops('ziwi')
    fireEvent.click(screen.getByRole('button', { name: t('List.tryAgain') }))
    await title(t('Menu.reports'))
  })
})
