import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const nextConfig: NextConfig = {
  // Lets `src/app/global-not-found.tsx` answer for every address that no page has.
  experimental: { globalNotFound: true },
  // Every picture is there in these four widths, and Next.js makes no other: `/_next/image` answers 404 (docs/adr/0028).
  images: {
    loader: 'custom',
    loaderFile: './src/lib/picture-address.ts',
    deviceSizes: [400, 800, 1200, 1600],
    imageSizes: [],
  },
}

/** Adds the three languages: it leads next-intl to `src/i18n/request.ts`. */
export default createNextIntlPlugin()(nextConfig)
