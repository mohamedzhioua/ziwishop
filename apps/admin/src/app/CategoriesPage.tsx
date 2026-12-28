import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { Category, Language } from '@ziwishop/api-client'
import { useLocale, useTranslations } from 'use-intl'
import { categoriesQuery, orderSave } from './categoriesQuery'
import { pathName } from './categoryPaths'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { MissingTexts } from './MissingTexts'
import { Name } from './Name'
import { SortedRows } from './SortedRows'

/** The tree of the categories. Here staff sort it. The names of each one, and where it stands, are on its own page. */
export function CategoriesPage() {
  const t = useTranslations()
  const list = useQuery(categoriesQuery)

  return (
    <FormPage
      back={{ to: '/content', name: t('Menu.content') }}
      title={t('Categories.title')}
      about={t('Categories.about')}
      asked={[list]}
      queryKey={categoriesQuery.queryKey}
      failed={t('List.failed')}
    >
      {(openAgain) =>
        list.data && (
          <>
            <Link to="/content/categories/new" className={link}>
              {t('Categories.add')}
            </Link>
            {list.data.categories.length === 0 ? (
              <p>{t('Categories.empty')}</p>
            ) : (
              <Form stored={list.data.categories} saving={orderSave} onDiscard={openAgain} className="max-w-2xl">
                {(form) => <Level {...form} under={null} mainLanguage={list.data.mainLanguage} />}
              </Form>
            )}
          </>
        )
      }
    </FormPage>
  )
}

const link = 'inline-flex min-h-11 items-center underline underline-offset-4'

interface LevelProps extends Pick<FormFields<Category[]>, 'values' | 'change'> {
  /** The id of the category under which these stand. Null: the first level. */
  under: string | null
  mainLanguage: Language
}

/** A list inside its list for each level: that is how a screen reader hears the tree, and no colour says it. */
function Level({ values: categories, change, under, mainLanguage }: LevelProps) {
  const reader = useLocale()
  const rows = categories.filter(({ parentId }) => parentId === under)
  if (rows.length === 0) return null

  /** The whole tree with these rows in their new order. All the others stay where they are. */
  function sort(sorted: Category[], next?: string) {
    const rest = sorted.values()
    change(
      categories.map((one) => (one.parentId === under ? rest.next().value! : one)),
      next,
    )
  }

  return (
    <div className={under ? 'ms-1 mt-3 border-s border-line ps-4' : undefined}>
      <SortedRows
        texts="Categories"
        id={under ?? undefined}
        rows={rows}
        nameOf={(category) => pathName(category, { categories, mainLanguage }, reader)}
        change={sort}
      >
        {({ id, texts }, _, buttons) => (
          <>
            <div className="flex items-center gap-2">
              <div className="me-auto">
                <Link to="/content/categories/$id" params={{ id }} className={`${link} wrap-anywhere`}>
                  <Name texts={texts} mainLanguage={mainLanguage} />
                </Link>
                <MissingTexts texts={texts} />
              </div>
              {buttons}
            </div>
            <Level values={categories} change={change} under={id} mainLanguage={mainLanguage} />
          </>
        )}
      </SortedRows>
    </div>
  )
}
