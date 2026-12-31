import { createNavigation } from 'next-intl/navigation'

import { routing } from './routing'

/** Next's own link and address, which keep country and language. Never take these from `next/link` or `next/navigation`. */
export const { Link, usePathname, useRouter, getPathname } = createNavigation(routing)
