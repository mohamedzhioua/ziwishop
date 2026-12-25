import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const nextConfig: NextConfig = {
  // Lets `src/app/global-not-found.tsx` answer for every address that no page has.
  experimental: { globalNotFound: true },
}

/** Adds the three languages: it leads next-intl to `src/i18n/request.ts`. */
export default createNextIntlPlugin()(nextConfig)
