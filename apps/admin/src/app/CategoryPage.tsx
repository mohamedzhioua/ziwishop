import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { Category, CategoryList } from '@ziwishop/api-client'
import { useLocale, useTranslations } from 'use-intl'
import { categoriesQuery, categorySave, type SentCategory } from './categoriesQuery'
import { pathName, pathTo } from './categoryPaths'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { languages, type Language } from './languages'
import { Name } from './Name'
import { NameFields } from './NameFields'
import { UnknownPage } from './UnknownPage'

/** The page of one category. It comes out of the whole tree, which the page needs anyway to offer a place in it. */
export function CategoryPage({ id }: { id: string }) {
  const t = useTranslations()
  const list = useQuery(categoriesQuery)
  const category = list.data?.categories.find((one) => one.id === id)
  if (list.data && !category) return <UnknownPage />

  return (
    <FormPage
      back={{ to: '/content/categories', name: t('Categories.title') }}
      title={list.data && category ? <Name {...list.data} texts={category.texts} /> : t('Categories.category')}
      asked={[list]}
      queryKey={categoriesQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        list.data &&
        category && (
          <Form stored={category} saving={categorySave} onDiscard={openAgain} className="max-w-2xl">
            {(form) => <CategoryFields {...form} list={list.data} />}
          </Form>
        )
      }
    </FormPage>
  )
}

/** Nobody has typed yet. All three languages stand there, because a save names each of them. */
const newCategory: SentCategory = {
  parentId: null,
  texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null })),
}

export function NewCategoryPage() {
  const t = useTranslations()
  const navigate = useNavigate()
  const list = useQuery(categoriesQuery)

  function openPageOf({ id }: Category) {
    // It takes the place of this page: "back" then leads to the tree, not to an empty form.
    const opened = navigate({ to: '/content/categories/$id', params: { id }, replace: true })
    // The button that was pressed is gone. The keyboard begins again at the title.
    void opened.then(() => document.querySelector('h1')?.focus())
  }

  return (
    <FormPage
      back={{ to: '/content/categories', name: t('Categories.title') }}
      title={t('Categories.new')}
      asked={[list]}
      queryKey={categoriesQuery.queryKey}
      failed={t('Page.failed')}
    >
      {(openAgain) =>
        list.data && (
          <Form
            stored={newCategory}
            saving={categorySave}
            isNew
            onSaved={openPageOf}
            onDiscard={openAgain}
            className="max-w-2xl"
          >
            {(form) => <CategoryFields {...form} list={list.data} />}
          </Form>
        )
      }
    </FormPage>
  )
}

function CategoryFields(props: FormFields<SentCategory> & { list: CategoryList }) {
  const { values: category, change, sent, wrong, list } = props
  const t = useTranslations()
  const reader = useLocale()
  // A reason belongs to the value that was sent, and goes away when that one is changed.
  const isSent = sent?.parentId === category.parentId
  const wrongPlace = isSent ? wrong.find(({ field }) => field === '/parentId')?.code : undefined

  return (
    <>
      <NameFields {...props} mainLanguage={list.mainLanguage} />
      <label htmlFor="under" className="mt-6 block font-semibold">
        {t('Categories.under')}
      </label>
      <p id="under-levels" className="mt-1 text-ink-soft">
        {t('Categories.levels')}
      </p>
      <select
        id="under"
        value={category.parentId ?? ''}
        onChange={(event) => change({ ...category, parentId: event.target.value || null })}
        aria-invalid={wrongPlace !== undefined}
        aria-describedby={`under-levels${wrongPlace ? ' under-wrong' : ''}`}
        className="mt-2 min-h-11 w-full rounded border border-line bg-panel px-3 aria-invalid:border-problem"
      >
        <option value="">{t('Categories.top')}</option>
        {placesFor(category, list.categories).map((place) => (
          <option key={place.id} value={place.id}>
            {pathName(place, list, reader)}
          </option>
        ))}
      </select>
      {wrongPlace && (
        <p id="under-wrong" className="mt-1.5 text-sm text-problem">
          {t(wrongPlace === 'not-valid' ? 'Categories.noPlace' : `FieldCode.${wrongPlace}`)}
        </p>
      )}
      {category.id && <p className="mt-6 text-ink-soft">{t('Categories.notDeleted')}</p>}
    </>
  )
}

const LEVELS = 3

/**
 * The categories under which this one can stand, with all that stands under it. The API judges it once more. The one that
 * was chosen is always among them, also when somebody else has moved it to where it takes none.
 */
function placesFor(category: SentCategory, all: Category[]): Category[] {
  const levelsFrom = (id?: string): number =>
    1 + Math.max(0, ...all.filter(({ parentId }) => parentId === id).map((one) => levelsFrom(one.id)))

  return all.filter((place) => {
    const path = pathTo(place, all)
    const takesIt = path.length + levelsFrom(category.id) <= LEVELS && !path.some(({ id }) => id === category.id)
    return takesIt || place.id === category.parentId
  })
}
