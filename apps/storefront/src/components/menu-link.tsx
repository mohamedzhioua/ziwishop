'use client'

import { useParams } from 'next/navigation'
import type { ReactNode } from 'react'

import { Link, usePathname } from '@/i18n/navigation'

interface Props {
  /** The address of a category. Without one the link leads to New. */
  address?: string
  children: ReactNode
}

/** A link of the menu. It marks the page that is open. The browser has to find that out: the frame stays while pages change. */
export function MenuLink({ address, children }: Props) {
  const open = usePathname()
  const params = useParams()
  const href = address
    ? { pathname: '/categories/[address]/[[...page]]' as const, params: { address, page: [] } }
    : { pathname: '/new/[[...page]]' as const, params: { page: [] } }
  // An address with Arabic letters stands there as the browser writes it.
  const isOpen = open === href.pathname && (!address || params.address === encodeURIComponent(address))

  return (
    <Link
      href={href}
      aria-current={isOpen ? 'page' : undefined}
      className="inline-flex min-h-11 items-center underline-offset-4 hover:underline aria-[current]:underline"
    >
      {children}
    </Link>
  )
}
