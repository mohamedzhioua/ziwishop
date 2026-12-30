import { places } from '@/i18n/routing'
import { askedOrigin } from '@/lib/origin'

/** What search engines ask for first: where the lists of `[locale]/sitemap.ts` are, one for each country and language. */
export async function GET() {
  const origin = await askedOrigin()
  const files = places.map(({ home }) => {
    const { href } = new URL(`${home}/sitemap.xml`, origin)
    return `<sitemap><loc>${href}</loc></sitemap>`
  })
  const index = `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.join('')}</sitemapindex>`
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>${index}`, {
    headers: { 'content-type': 'application/xml' },
  })
}
