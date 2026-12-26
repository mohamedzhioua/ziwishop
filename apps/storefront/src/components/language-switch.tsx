'use client'

import { useLocale } from 'next-intl'
import { useParams } from 'next/navigation'
import type { ComponentProps } from 'react'

import { Link, usePathname } from '@/i18n/navigation'
import { languages, routing } from '@/i18n/routing'

/** The same page in the three languages. Each is a real address, so it works without a script too. */
export function LanguageSwitch({ label }: { label: string }) {
  const current = useLocale()
  const pathname = usePathname()
  // The address on the screen and its changing parts belong together. The types cannot know that.
  const here = { pathname, params: useParams() } as ComponentProps<typeof Link>['href']

  return (
    <nav aria-label={label}>
      <ul className="flex gap-x-5">
        {routing.locales.map((language) => (
          <li key={language}>
            <Link
              href={here}
              locale={language}
              lang={language}
              aria-current={language === current ? 'true' : undefined}
              className="hover:underline aria-[current]:text-ink aria-[current]:underline"
            >
              {languages[language].name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
