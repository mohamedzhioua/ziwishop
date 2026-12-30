import { notFound } from 'next/navigation'

/** The number at the end of the address of a list, such as `/2`. Page 1 has only the address without one (docs/adr/0030). */
export function pageIn(parts: string[] = []): number {
  if (parts.length === 0) return 1
  const page = Number(parts[0])
  const isNext = parts.length === 1 && Number.isSafeInteger(page) && page > 1 && String(page) === parts[0]
  return isNext ? page : notFound()
}

/** A list without a product has one page, which says so. */
export const lastPage = ({ total, size }: { total: number; size: number }) => Math.max(1, Math.ceil(total / size))
