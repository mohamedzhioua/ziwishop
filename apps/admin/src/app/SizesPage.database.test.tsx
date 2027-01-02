// The way of a size from the form into PostgreSQL and back, and the way of a refusal to its field. No answer of the API is
// written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react'
import { adminSizesList, adminSizesSave } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage } from './languages'
import { createAppRouter } from './router'

const shop = 'ziwi'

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
  'the list of sizes, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(() => {
      api.setConfig({ baseUrl: running!.origin })
    })
    afterAll(() => running!.close())

    const field = (place: number, description?: string) =>
      screen.findByRole('textbox', { name: t('Sizes.size', { place }), description })
    // A browser hides the fields of a closed part, jsdom does not.
    const names = () =>
      screen
        .queryAllByRole<HTMLInputElement>('textbox')
        .filter((field) => !field.closest('details:not([open])'))
        .map(({ value }) => value)
    const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
    const type = async (place: number, name: string) =>
      fireEvent.change(await field(place), { target: { value: name } })

    test('keeps what was typed, names a taken size at its field, and notices what somebody else wrote', async () => {
      rememberLanguage('en')
      render(
        <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/sizes'] }))} />,
      )
      await press(t('Sizes.add'))
      await type(1, 'L')
      await press(t('Sizes.add'))
      await type(2, 'S')
      await press(t('Sizes.up', { place: 2 }))
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const { data: kept } = await adminSizesList({ client: api, path: { shop }, throwOnError: true })
      expect(kept.sizes.map(({ name }) => name)).toEqual(['S', 'L'])

      await type(2, 'S')
      await press(t('Form.save'))
      expect(await field(2, t('FieldCode.taken'))).toBeDefined()

      // Somebody else renames one size.
      const others = [{ ...kept.sizes[0]!, name: 'Small' }, kept.sizes[1]!]
      const { data: renamed } = await adminSizesSave({
        client: api,
        path: { shop },
        body: { sizes: others },
        throwOnError: true,
      })
      await type(2, 'Large')
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.changed'))).toBeDefined()
      expect(names()).toEqual(['S', 'Large'])

      await press(t('Form.openNew'))
      expect(await screen.findByDisplayValue('Small')).toBeDefined()
      expect(names()).toEqual(['Small', 'L'])

      // Later they add one.
      await adminSizesSave({
        client: api,
        path: { shop },
        body: { sizes: [...renamed.sizes, { name: 'XL' }] },
        throwOnError: true,
      })
      await type(2, 'Large')
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.changed'))).toBeDefined()
      expect(names()).toEqual(['Small', 'Large'])

      await press(t('Form.openNew'))
      expect(await screen.findByDisplayValue('XL')).toBeDefined()
      expect(names()).toEqual(['Small', 'L', 'XL'])
      await type(2, 'Large')
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
    })

    test('keeps the name of a size in one language, and names it at its field when another size is called so there', async () => {
      const sizes = [
        ...(await adminSizesList({ client: api, path: { shop }, throwOnError: true })).data.sizes,
        { name: '40' },
        { name: '42' },
      ]
      await adminSizesSave({ client: api, path: { shop }, body: { sizes }, throwOnError: true })
      rememberLanguage('en')
      render(
        <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ['/ziwi/products/sizes'] }))} />,
      )
      const french = async (place: number) =>
        (await field(place)).parentElement!.querySelector<HTMLInputElement>('details input[lang="fr"]')!
      const typeFrench = async (place: number, name: string) =>
        fireEvent.change(await french(place), { target: { value: name } })

      await typeFrench(sizes.length - 1, 'Quarante')
      await press(t('Form.save'))
      expect(await screen.findByText(t('Form.saved'))).toBeDefined()
      const { data: kept } = await adminSizesList({ client: api, path: { shop }, throwOnError: true })
      expect(kept.sizes.at(-2)).toMatchObject({
        name: '40',
        texts: [{ name: null }, { name: 'Quarante' }, { name: null }],
      })

      await typeFrench(sizes.length, 'QUARANTE')
      await press(t('Form.save'))
      expect(await screen.findByText(t('FieldCode.taken'))).toBeDefined()
      expect(document.activeElement).toBe(await french(sizes.length))
    })
  },
)
