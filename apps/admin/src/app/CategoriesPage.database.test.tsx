// The way of a category from the form into PostgreSQL and back: its place in the tree, its order, a refusal at its field, and
// the products that are in it. No answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import {
  adminCategoriesAdd,
  adminCategoriesList,
  adminCategoriesSave,
  adminProductsAdd,
  adminProductsOne,
} from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { shop } from '../first-shop'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage } from './languages'
import { createAppRouter } from './router'

const running = await startApi()
const t = createTranslator({ locale: 'en', messages: languages.en.texts })

// Asks the network, and the whole check may keep the computer busy.
configure({ asyncUtilTimeout: 20_000 })
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe(
  'the categories, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(() => {
      api.setConfig({ baseUrl: running!.origin })
    })
    afterAll(() => running!.close())

    const names = (name: string) => (['ar', 'fr', 'en'] as const).map((language) => ({ language, name }))
    /** Somebody else adds one. */
    async function add(name: string, parentId: string | null) {
      const { data } = await adminCategoriesAdd({
        client: api,
        path: { shop },
        body: { parentId, texts: names(name) },
        throwOnError: true,
      })
      return data
    }
    const kept = async () =>
      (await adminCategoriesList({ client: api, path: { shop }, throwOnError: true })).data.categories

    const title = (name: string) => screen.findByRole('heading', { level: 1, name })
    const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
    const follow = async (name: string) =>
      fireEvent.click(await within(screen.getByRole('main')).findByRole('link', { name }))
    const type = async (name: string) =>
      fireEvent.change(await screen.findByRole('textbox', { name: languages.en.name }), { target: { value: name } })
    const place = (description?: string) =>
      screen.findByRole<HTMLSelectElement>('combobox', { name: t('Categories.under'), description })
    /** Chooses a place by what the reader sees there. */
    async function choose(path: string) {
      const field = await place()
      const option = await within(field).findByRole<HTMLOptionElement>('option', { name: path })
      fireEvent.change(field, { target: { value: option.value } })
    }

    test('keeps the tree that staff make, sort and change, and the categories that they tick for a product', async () => {
      rememberLanguage('en')
      const router = createAppRouter(createMemoryHistory({ initialEntries: ['/content/categories'] }))
      render(<RouterProvider router={router} />)
      expect(await screen.findByText(t('Categories.empty'))).toBeDefined()
      await follow(t('Categories.add'))
      await type(' Women ')
      await press(t('Form.save'))
      await title('Women')

      await follow(t('Categories.title'))
      await follow(t('Categories.add'))
      await title(t('Categories.new'))
      await type('Dresses')
      await choose('Women')
      await press(t('Form.save'))
      await title('Dresses')
      const [women, dresses] = await kept()
      expect([women, dresses]).toMatchObject([
        { version: 1, parentId: null, address: 'women' },
        { version: 1, parentId: women!.id, address: 'women-dresses' },
      ])

      const girls = await add('Girls', null)
      const girlsDresses = await add('Dresses', girls.id)
      await follow(t('Categories.title'))
      await press(t('Categories.up', { name: 'Girls' }))
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      expect((await kept()).map(({ address }) => address)).toEqual(['girls', 'girls-dresses', 'women', 'women-dresses'])

      // While somebody puts these under the dresses for women, somebody else puts those onto the third level.
      fireEvent.click(screen.getAllByRole('link', { name: 'Dresses' })[0]!)
      await title('Dresses')
      await choose('Women › Dresses')
      const gowns = await add('Gowns', women!.id)
      const body = { version: dresses!.version, parentId: gowns.id, texts: dresses!.texts }
      await adminCategoriesSave({ client: api, path: { shop, id: dresses!.id }, body, throwOnError: true })
      await press(t('Form.save'))
      const refused = await place(`${t('Categories.levels')} ${t('Categories.noPlace')}`)
      await within(refused).findByRole('option', { name: 'Women › Gowns › Dresses', selected: true })
      fireEvent.change(refused, { target: { value: gowns.id } })
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const moved = { id: girlsDresses.id, parentId: gowns.id, address: 'girls-dresses' }
      expect((await kept()).find(({ id }) => id === girlsDresses.id)).toMatchObject(moved)

      const { data: kaftan } = await adminProductsAdd({
        client: api,
        path: { shop },
        body: { texts: names('Kaftan').map((text) => ({ ...text, description: null })) },
        throwOnError: true,
      })
      void router.navigate({ to: '/products/$id', params: { id: kaftan.id } })
      await title('Kaftan')
      const part = await screen.findByRole('group', { name: t('Categories.title') })
      part.querySelector('details')!.open = true
      fireEvent.click(within(part).getByRole('checkbox', { name: 'Women › Gowns' }))
      fireEvent.click(within(part).getByRole('checkbox', { name: 'Girls' }))
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const { data: saved } = await adminProductsOne({ client: api, path: { shop, id: kaftan.id }, throwOnError: true })
      expect(saved.categories.toSorted()).toEqual([gowns.id, girls.id].toSorted())
      const chosen = within(part).getAllByRole('listitem')
      expect(chosen.map(({ textContent }) => textContent)).toEqual(['Girls', 'Women › Gowns'])
    })
  },
)
