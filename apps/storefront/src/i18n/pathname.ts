import { createNavigation } from 'next-intl/navigation'

import { routing } from './routing'

const inCountry = createNavigation(routing)

/** A page of a shop: the shop, its country and language, and the page as `routing.ts` lists it. */
export type Page = { shop: string } & Parameters<typeof inCountry.getPathname>[0]

/** The path of a page. This is the one place that puts the shop in front of the country. */
export const getPathname = ({ shop, ...page }: Page): string => startOf(shop) + inCountry.getPathname(page)

/** Where a shop asks for the country. Each other address of it begins so. */
export const startOf = (shop: string) => `/${shop}`
