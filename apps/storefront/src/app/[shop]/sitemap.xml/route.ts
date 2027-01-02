import { places } from '@/i18n/routing'
import { askedOrigin } from '@/lib/origin'
import { wholeAddress } from '@/lib/shop-address'

// Made at each visit: it says where it was asked.
export const dynamic = 'force-dynamic'

/** What search engines ask a shop for first: where the lists of `[locale]/sitemap.ts` are, one for each country and language. */
export async function GET(_: Request, { params }: RouteContext<'/[shop]/sitemap.xml'>) {
  const { shop } = await params
  const origin = await askedOrigin()
  const files = places.map(({ locale }) => {
    const home = wholeAddress({ shop, locale, href: '/' }, origin)
    return `<sitemap><loc>${home}/sitemap.xml</loc></sitemap>`
  })
  const index = `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.join('')}</sitemapindex>`
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>${index}`, {
    headers: { 'content-type': 'application/xml' },
  })
}
