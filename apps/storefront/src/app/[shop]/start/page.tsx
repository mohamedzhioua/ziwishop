import { CountryChoice } from '@/components/country-choice'

// Made at each visit. It asks the API for nothing, so that it opens without one. A kept page would stay for each word that
// somebody makes up while nobody can say which shops there are.
export const dynamic = 'force-dynamic'

/** The country comes first. `proxy.ts` shows this page at the address of the shop alone. It is the same for everybody. */
export default function StartPage() {
  return <CountryChoice />
}
