import type { Category, CategoryList, Language } from '@ziwishop/api-client'

/** The category after all those above it, the first one first. So "Dresses" under "Women" looks like no other one. */
export function pathTo(category: Category, all: Category[]): Category[] {
  const above = all.find(({ id }) => id === category.parentId)
  return above ? [...pathTo(above, all), category] : [category]
}

/** The same as one text, in the language of the reader, for what takes only a text. Every other place has `CategoryPath`. */
export function pathName(category: Category, { categories, mainLanguage }: CategoryList, reader: Language): string {
  const nameIn = ({ texts }: Category, language: Language) => texts.find((text) => text.language === language)?.name
  return pathTo(category, categories)
    .map((one) => nameIn(one, reader) ?? nameIn(one, mainLanguage))
    .join(' › ')
}
