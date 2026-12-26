/** The languages of the shop. The two fronts have the same three, in `i18n/routing.ts` and its like. */
export const LANGUAGES = ['ar', 'fr', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

/** The one whose text must always be there (decision 0023). English until question Q1 is answered. */
export const MAIN_LANGUAGE: Language = 'en'
