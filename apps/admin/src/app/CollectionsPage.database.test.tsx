// The way of a collection from the form into PostgreSQL and back: its address, its order, and the products that are in it. No
// answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { adminCollectionsList, adminProductsAdd, adminProductsOne } from '@ziwishop/api-client'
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
  'the collections, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(() => {
      api.setConfig({ baseUrl: running!.origin })
    })
    afterAll(() => running!.close())

    const kept = async () =>
      (await adminCollectionsList({ client: api, path: { shop }, throwOnError: true })).data.collections
    const title = (name: string) => screen.findByRole('heading', { level: 1, name })
    const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
    const follow = async (name: string) =>
      fireEvent.click(await within(screen.getByRole('main')).findByRole('link', { name }))

    test('keeps what staff make and sort, and the collections that they tick for a product', async () => {
      rememberLanguage('en')
      const router = createAppRouter(createMemoryHistory({ initialEntries: ['/content/collections'] }))
      render(<RouterProvider router={router} />)
      expect(await screen.findByText(t('Collections.empty'))).toBeDefined()
      for (const name of ['Summer linen', 'Gifts', 'Gifts']) {
        await follow(t('Collections.add'))
        const field = await screen.findByRole('textbox', { name: languages.en.name })
        fireEvent.change(field, { target: { value: ` ${name} ` } })
        await press(t('Form.save'))
        await title(name)
        await follow(t('Collections.title'))
        await title(t('Collections.title'))
      }

      await press(t('Collections.down', { name: 'Summer linen' }))
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const all = await kept()
      expect(all.map(({ address }) => address)).toEqual(['gifts', 'summer-linen', 'gifts-2'])

      const names = (['ar', 'fr', 'en'] as const).map((language) => ({ language, name: 'Kaftan', description: null }))
      const body = { texts: names }
      const { data: kaftan } = await adminProductsAdd({ client: api, path: { shop }, body, throwOnError: true })
      void router.navigate({ to: '/products/$id', params: { id: kaftan.id } })
      await title('Kaftan')
      const part = await screen.findByRole('group', { name: t('Collections.title') })
      fireEvent.click(within(part).getByRole('checkbox', { name: 'Summer linen' }))
      fireEvent.click(within(part).getAllByRole('checkbox', { name: 'Gifts' })[1]!)
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const { data: saved } = await adminProductsOne({ client: api, path: { shop, id: kaftan.id }, throwOnError: true })
      expect(saved.collections.toSorted()).toEqual([all[1]!.id, all[2]!.id].toSorted())
    })
  },
)
