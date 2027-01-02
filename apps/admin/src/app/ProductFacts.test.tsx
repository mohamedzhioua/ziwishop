import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import type { AdminProduct, FactChoices, WrongField } from '@ziwishop/api-client'
import { createTranslator } from 'use-intl/core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { languages, rememberLanguage, type Language } from './languages'
// The router loads this page when it opens. Loaded here, that costs the first test no time on a busy computer.
import './ProductPage'
import { createAppRouter } from './router'

// Seen on a busy computer: the first page of a file took longer than the second that is usual here.
configure({ asyncUtilTimeout: 10_000 })
vi.setConfig({ testTimeout: 30_000 })

const inAll = (ar: string, fr: string, en: string) => [
  { language: 'ar' as const, name: ar },
  { language: 'fr' as const, name: fr },
  { language: 'en' as const, name: en },
]
const choices: FactChoices = {
  fibres: [
    { code: 'wool', names: inAll('صوف', 'laine', 'wool') },
    { code: 'cotton', names: inAll('قطن', 'coton', 'cotton') },
    { code: 'viscose', names: inAll('فسكوز', 'viscose', 'viscose') },
  ],
  countries: [
    { code: 'PT', names: inAll('البرتغال', 'Portugal', 'Portugal') },
    // In French it begins with an accent, and still stands before P.
    { code: 'ET', names: inAll('إثيوبيا', 'Éthiopie', 'Ethiopia') },
  ],
}
const care = (given: Partial<Record<Language, string>>) =>
  (['ar', 'fr', 'en'] as const).map((language) => ({ language, text: given[language] ?? null }))
const none: AdminProduct['facts'] = { fit: null, fabric: [], lining: [], care: care({}), origin: null }
const navy = { id: 'id-navy', texts: inAll('كحلي', 'Marine', 'Navy'), variants: [], pictures: [], model: null }
const bare: AdminProduct = {
  id: 'id-coat',
  version: 4,
  state: 'not-shown',
  texts: inAll('معطف', 'Manteau', 'Coat').map((text) => ({ ...text, description: null })),
  colours: [{ ...navy, missing: ['size-for-sale'] }],
  facts: none,
  categories: [],
  collections: [],
  sizeGuideId: null,
  stock: [],
  currencies: ['TND', 'EUR', 'GBP'],
  mainLanguage: 'en',
}
const facts: AdminProduct['facts'] = {
  fit: 'relaxed',
  fabric: [
    { fibre: 'wool', percent: 80 },
    { fibre: 'cotton', percent: 20 },
  ],
  lining: [{ fibre: 'viscose', percent: 100 }],
  care: care({ en: 'Wash by hand.' }),
  origin: 'PT',
}
const known: AdminProduct = {
  ...bare,
  facts,
  colours: [{ ...bare.colours[0]!, model: { height: 178, sizeId: 'id-m' } }],
}

let stored: AdminProduct
const save = vi.fn<(sent: unknown) => Response>()
const refuse = (...fields: WrongField[]) =>
  save.mockImplementation(() =>
    Response.json({ type: '/problems/wrong-value', title: '', status: 400, detail: '', fields }, { status: 400 }),
  )

beforeEach(() => {
  stored = bare
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method === 'PUT') return save(await request.json())
    const answers: Record<string, object> = {
      '/api/admin/ziwi/sizes': {
        sizes: ['S', 'M'].map((name) => ({ id: `id-${name.toLowerCase()}`, version: 1, name })),
      },
      '/api/admin/ziwi/categories': { categories: [], mainLanguage: 'en' },
      '/api/admin/ziwi/collections': { collections: [], mainLanguage: 'en' },
      '/api/admin/ziwi/facts': choices,
      '/api/admin/ziwi/size-guides': { sizeGuides: [], mainLanguage: 'en' },
      '/api/admin/ziwi/products/id-coat': stored,
    }
    return Response.json(answers[new URL(request.url).pathname])
  })
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  save.mockReset()
  vi.unstubAllGlobals()
})

describe.each(Object.keys(languages) as Language[])('the facts of a product in %s', (reader) => {
  const t = createTranslator({ locale: reader, messages: languages[reader].texts })
  const at = { ar: 0, fr: 1, en: 2 }[reader]
  /** The fibres and countries as this reader calls them. */
  const word = (code: string) =>
    [...choices.fibres, ...choices.countries].find((choice) => choice.code === code)!.names[at]!.name

  type Part = 'fabric' | 'lining'
  const part = (name: Part) => within(screen.getByRole('group', { name: t(`Facts.${name}`) }))
  const fibre = (name: Part, place: number, description?: string) =>
    part(name).getByRole<HTMLSelectElement>('combobox', { name: t('Facts.fibre', { place }), description })
  const percent = (name: Part, place: number, description?: string) =>
    part(name).getByRole<HTMLInputElement>('textbox', { name: t('Facts.percent', { place }), description })
  const choice = (name: string) => screen.getByRole<HTMLSelectElement>('combobox', { name })
  const height = (description?: string) =>
    screen.getByRole<HTMLInputElement>('textbox', { name: t('Model.height'), description })
  const careIn = (language: Language) =>
    within(screen.getByRole('group', { name: t('Facts.care') })).getByRole<HTMLTextAreaElement>('textbox', {
      name: languages[language].name,
    })
  const said = ({ selectedOptions }: HTMLSelectElement) => selectedOptions[0]!.textContent
  const set = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const remove = (name: Part, place: number) =>
    fireEvent.click(part(name).getByRole('button', { name: t('Facts.remove', { place }) }))
  const isWrong = (field: HTMLElement) => field.ariaInvalid === 'true'

  async function open(product: AdminProduct) {
    stored = product
    rememberLanguage(reader)
    const history = createMemoryHistory({ initialEntries: ['/ziwi/products/id-coat'] })
    render(<RouterProvider router={createAppRouter(history)} />)
    await screen.findByRole('group', { name: t('Facts.title') })
  }
  const saved = () => screen.findByText(t('Form.saved'))
  const refused = () => screen.findByText(t('Form.refused'))

  test('stand there as they are kept, in the words of the reader', async () => {
    await open(known)
    expect(said(choice(t('Facts.fit')))).toBe(t('Fit.relaxed'))
    expect([1, 2].map((place) => said(fibre('fabric', place)))).toEqual([word('wool'), word('cotton')])
    expect([1, 2].map((place) => percent('fabric', place).value)).toEqual(['80', '20'])
    expect([said(fibre('lining', 1)), percent('lining', 1).value]).toEqual([word('viscose'), '100'])
    expect(careIn('en').value).toBe('Wash by hand.')
    // The shop would show the English one, so the others are marked.
    expect(screen.getByRole('group', { name: t('Facts.care') }).textContent.split(t('Product.missing'))).toHaveLength(3)
    expect(said(choice(t('Facts.origin')))).toBe(word('PT'))
    expect([height().value, said(choice(t('Model.size')))]).toEqual(['178', 'M'])
    expect(screen.queryByRole('button', { name: t('Form.save') })).toBeNull()
  })

  test('may all be empty, and then nothing is said to be missing. The lists follow the alphabet of the reader', async () => {
    await open(bare)
    expect(within(screen.getByRole('group', { name: t('Facts.title') })).queryByText(t('Product.missing'))).toBeNull()
    expect([...choice(t('Facts.origin')).options].map(({ text }) => text)).toEqual(['–', word('ET'), word('PT')])
    press(t('Facts.add-fabric'))
    expect(document.activeElement).toBe(fibre('fabric', 1))
    const inOrder = {
      ar: ['صوف', 'فسكوز', 'قطن'],
      fr: ['coton', 'laine', 'viscose'],
      en: ['cotton', 'viscose', 'wool'],
    }
    expect([...fibre('fabric', 1).options].map(({ text }) => text)).toEqual([
      t('Facts.chooseFibre'),
      ...inOrder[reader],
    ])
  })

  test('go out with the one save of the product, each number as a number', async () => {
    save.mockImplementation(() => Response.json({ ...known, version: 5 }))
    await open(bare)
    set(choice(t('Facts.fit')), 'relaxed')
    for (const [name, place, code, share] of [
      ['fabric', 1, 'wool', '80'],
      // Some phones that are set to Arabic give only these digits.
      ['fabric', 2, 'cotton', '٢٠'],
      ['lining', 1, 'viscose', '100'],
    ] as const) {
      press(t(`Facts.add-${name}`))
      set(fibre(name, place), code)
      set(percent(name, place), share)
    }
    set(careIn('en'), 'Wash by hand.')
    set(choice(t('Facts.origin')), 'PT')
    set(height(), '178')
    set(choice(t('Model.size')), 'id-m')
    press(t('Form.save'))

    await saved()
    const colours = [{ ...navy, model: { height: 178, sizeId: 'id-m' } }]
    expect(save.mock.calls).toEqual([
      [{ version: 4, texts: bare.texts, colours, categories: [], collections: [], facts, sizeGuideId: null }],
    ])
  })

  test('are taken away again, and the save says so', async () => {
    save.mockImplementation(() => Response.json({ ...bare, version: 5 }))
    await open(known)
    set(choice(t('Facts.fit')), '')
    remove('fabric', 1)
    expect(said(fibre('fabric', 1))).toBe(word('cotton'))
    remove('fabric', 1)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t('Facts.add-fabric') }))
    remove('lining', 1)
    set(careIn('en'), '')
    set(choice(t('Facts.origin')), '')
    set(height(), '')
    set(choice(t('Model.size')), '')
    press(t('Form.save'))

    await saved()
    const emptied = { ...none, care: care({}).map((text) => (text.language === 'en' ? { ...text, text: '' } : text)) }
    expect(save.mock.calls).toEqual([
      [
        {
          version: 4,
          texts: bare.texts,
          colours: [navy],
          categories: [],
          collections: [],
          facts: emptied,
          sizeGuideId: null,
        },
      ],
    ])
  })

  test('say at every share that together they do not make 100, until one of them is changed', async () => {
    refuse({ field: '/facts/fabric', code: 'not-100-percent' })
    await open(known)
    set(percent('fabric', 2), '10')
    press(t('Form.save'))
    await refused()

    const reason = t('FieldCode.not-100-percent')
    expect(document.activeElement).toBe(percent('fabric', 1, reason))
    expect(isWrong(percent('fabric', 2, reason))).toBe(true)
    expect(isWrong(percent('lining', 1))).toBe(false)
    set(percent('fabric', 2), '20')
    expect([1, 2].map((place) => isWrong(percent('fabric', place)))).toEqual([false, false])
    expect(screen.queryByText(reason)).toBeNull()
  })

  test('say beside a fibre or a share what is wrong with that one. What is no number stays as it was typed', async () => {
    refuse(
      { field: '/facts/fabric/1/fibre', code: 'taken' },
      { field: '/facts/fabric/1/percent', code: 'missing' },
      { field: '/facts/lining/0/percent', code: 'too-large' },
    )
    await open(known)
    set(fibre('fabric', 2), 'wool')
    set(percent('fabric', 2), '19.5')
    set(percent('lining', 1), '101')
    press(t('Form.save'))
    await refused()

    expect(save.mock.lastCall![0]).toMatchObject({ facts: { fabric: [{}, { fibre: 'wool', percent: null }] } })
    expect(document.activeElement).toBe(fibre('fabric', 2, t('Facts.fibreTwice')))
    expect(percent('fabric', 2, t('Facts.notAShare')).value).toBe('19.5')
    expect(isWrong(percent('lining', 1, t('Facts.notAShare')))).toBe(true)
    set(fibre('fabric', 2), 'cotton')
    expect(isWrong(fibre('fabric', 2))).toBe(false)
    expect(isWrong(percent('fabric', 2))).toBe(true)
  })

  test('need both the height and the size of a model, and the height in whole centimetres', async () => {
    refuse({ field: '/colours/0/model/height', code: 'missing' }, { field: '/colours/0/model/sizeId', code: 'missing' })
    await open(bare)
    set(height(), '1.78')
    press(t('Form.save'))
    await refused()

    expect(save.mock.lastCall![0]).toMatchObject({ colours: [{ model: { height: null, sizeId: null } }] })
    expect(document.activeElement).toBe(height(t('Model.notAHeight')))
    expect(height().value).toBe('1.78')
    const size = choice(t('Model.size'))
    expect(isWrong(size)).toBe(true)
    set(size, 'id-s')
    expect(isWrong(size)).toBe(false)
  })
})
