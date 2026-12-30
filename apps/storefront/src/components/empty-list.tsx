import type { ComponentProps, ReactNode } from 'react'

import { Link } from '@/i18n/navigation'

interface Props {
  text: ReactNode
  /** Where a buyer can go on, and what the link there says. */
  href: ComponentProps<typeof Link>['href']
  to: ReactNode
}

/** Stands where the cards of a list would be when it has nothing to show. */
export function EmptyList({ text, href, to }: Props) {
  return (
    <div className="grid justify-items-start gap-5 px-gutter pt-6">
      <p className="text-lead text-muted">{text}</p>
      <Link href={href} className="bg-accent px-6 py-3 text-on-accent hover:underline">
        {to}
      </Link>
    </div>
  )
}
