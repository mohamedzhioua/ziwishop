import type { Metadata } from 'next'

import { StartFrame } from '@/components/start-frame'
import { author } from '@/content/author'
import { inEachLanguage } from '@/lib/texts'

export async function generateMetadata(): Promise<Metadata> {
  const descriptions = await inEachLanguage('Site.description')
  return { title: 'ZIWI', authors: author, description: descriptions.map(({ text }) => text).join(' ') }
}

export default function StartLayout({ children }: LayoutProps<'/[shop]/start'>) {
  return <StartFrame>{children}</StartFrame>
}
