'use client'

import NextLink from 'next/link'
import { usePathname as useAddress, useRouter as useNextRouter } from 'next/navigation'
import { useMemo, type ComponentProps } from 'react'

import { useHere } from './here'
import { getPathname, type Page } from './pathname'
import { routing } from './routing'

type Href = Page['href']
type Pathname = keyof typeof routing.pathnames

/** Next's own link, to a page of the same shop, country and language. */
export function Link({ href, ...rest }: Omit<ComponentProps<typeof NextLink>, 'href'> & { href: Href }) {
  return <NextLink href={getPathname({ ...useHere(), href })} {...rest} />
}

/** Each page of `routing.ts`, with what an address that opens it looks like. */
const pages = (Object.keys(routing.pathnames) as Pathname[]).map((page) => {
  const parts = page.replace('/[[...page]]', '(/.*)?').replace('[address]', '[^/]+')
  return [page, new RegExp(`^${parts}$`)] as const
})

/** Which page is open, such as `/products/[address]`. An address that no page has comes as it is: the types cannot know that. */
export function usePathname(): Pathname {
  const address = useAddress()
  const { shop, locale } = useHere()
  // While the server makes a page, its address is the one inside the app, such as `/my-shop/ar-TN/new` (`src/proxy.ts`).
  const start = [getPathname({ shop, locale, href: '/' }), `/${shop}/${locale}`].find(
    (start) => address === start || address.startsWith(`${start}/`),
  )
  const inside = address.slice(start?.length) || '/'
  return pages.find(([, looks]) => looks.test(inside))?.[0] ?? (inside as Pathname)
}

export function useRouter() {
  const router = useNextRouter()
  const here = useHere()
  return useMemo(() => ({ replace: (href: Href) => router.replace(getPathname({ ...here, href })) }), [router, here])
}
