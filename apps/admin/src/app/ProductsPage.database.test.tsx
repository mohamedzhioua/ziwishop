// The way of one product into the admin: the command writes it into PostgreSQL, the API serves it, the list shows it. No
// answer of the API is written by hand here.
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, render, screen } from '@testing-library/react'
import { createTranslator } from 'use-intl/core'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { startApi } from '../../../api/test/support/running-api.mjs'
import { api } from '../lib/api'
import { languages, rememberLanguage, type Language } from './languages'
import { createAppRouter } from './router'

const word = 'abc'
const running = await startApi()
const ownTexts = {
  en: {
    first: {
      name: 'Merino crew-neck',
      colours: ['Navy', 'Sand'],
      prices: ['TND 177.000€59.00£49.00', 'TND 192.000€64.00£54.00'],
    },
    second: { name: 'Kaftan قفطان abc', colour: 'White', price: 'TND 267.000€89.00£79.00' },
  },
  fr: {
    first: {
      name: 'Pull col rond en mérinos',
      colours: ['Bleu marine', 'Sable'],
      prices: ['177,000 TND59,00 €49,00 £GB', '192,000 TND64,00 €54,00 £GB'],
    },
    second: { name: 'Kaftan قفطان abc', colour: 'White', price: '267,000 TND89,00 €79,00 £GB' },
  },
  ar: {
    first: {
      name: 'كنزة ميرينو بياقة مستديرة',
      colours: ['كحلي', 'رملي'],
      prices: ['177.000 د.ت.59.00 €49.00 UK£', '192.000 د.ت.64.00 €54.00 UK£'],
    },
    second: { name: 'قفطان abc', colour: 'أبيض', price: '267.000 د.ت.89.00 €79.00 UK£' },
  },
}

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
  'the list of products, from the database',
  { skip: running === null }, // no database answers
  () => {
    beforeAll(async () => {
      api.setConfig({ baseUrl: running!.origin })
      await running!.fill('first', word)
      await running!.fill('second', word)
      // The command starts twice, and each start reads all its files. On a busy computer that takes a minute.
    }, 180_000)
    afterAll(() => running!.close())

    describe.each(Object.keys(languages) as Language[])('in %s', (language) => {
      const t = createTranslator({ locale: language, messages: languages[language].texts })
      const own = ownTexts[language]

      function openList(address: string) {
        rememberLanguage(language)
        render(
          <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: [`/ziwi${address}`] }))} />,
        )
      }
      /** What stands in the rows of one product, cell by cell, without the marks that turn a price around. */
      async function rowsOf(name: string) {
        const group = (await screen.findByText(name)).closest('tbody')!
        return [...group.rows].map((row) =>
          [...row.cells].map((cell) =>
            cell.textContent.replace(/[\u061c\u200e\u200f]/g, '').replace(/[\u00a0\u202f]/g, ' '),
          ),
        )
      }

      test('shows the product with its six variants, each with its three prices', async () => {
        const { name, colours, prices } = own.first
        openList('/products')

        expect(await rowsOf(`${name} ${word}`)).toEqual([
          [`${name} ${word}${t('ProductState.in-shop')}`],
          [colours[0], 'S', 'MERINO-NAVY-S-ABC', prices[0]],
          ['M', 'MERINO-NAVY-M-ABC', prices[0]],
          ['L', 'MERINO-NAVY-L-ABC', prices[1]],
          [colours[1], 'S', 'MERINO-SAND-S-ABC', prices[0]],
          ['M', 'MERINO-SAND-M-ABC', prices[0]],
          ['L', 'MERINO-SAND-L-ABC', prices[1]],
        ])
        expect(screen.getByRole('table', { name: t('Menu.products') })).toBeDefined()
        expect(screen.getByRole('status').textContent).toBe(t('List.page', { page: 1, pages: 1 }))
      })

      test('shows a missing name in the main language, and says in which languages a text is missing', async () => {
        const { name, colour, price } = own.second
        const notTranslated = language === 'fr' ? 'Non traduit' : ''
        openList('/products')

        expect(await rowsOf(name)).toEqual([
          // The description in Arabic is missing, and both texts in French.
          [`${name}${t('ProductState.in-shop')}${t('Products.missingTexts').replace('\u00a0', ' ')}العربيةFrançais`],
          [colour + notTranslated, 'S', 'KAFTAN-WHITE-S-ABC', price],
          ['M', 'KAFTAN-WHITE-M-ABC', price],
        ])
        if (notTranslated) expect(screen.getByText(name).outerHTML).toBe(`<span lang="en" dir="ltr">${name}</span>`)
      })

      test('says that a page after the last one has no products', async () => {
        openList('/products?page=99')

        expect(await screen.findByText(t('Products.empty'))).toBeDefined()
        expect(screen.queryByRole('table')).toBeNull()
      })

      test.each([
        ['0', 'too-small'],
        ['1.5', 'not-a-whole-number'],
        ['abc', 'not-a-whole-number'],
      ] as const)('says what is wrong with page %s in the address', async (page, code) => {
        openList(`/products?page=${page}`)

        expect(await screen.findByText(t('List.failed'))).toBeDefined()
        expect(screen.getByRole('status').textContent).toBe(`${t('List.failed')}page – ${t(`FieldCode.${code}`)}`)
        expect(screen.queryByRole('button', { name: t('List.tryAgain') })).toBeNull()
      })
    })
  },
)
