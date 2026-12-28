import { Link, type LinkProps } from '@tanstack/react-router'

/** The way back, above the title of a page that is reached from another one. */
export function BackLink({ to, name }: { to: LinkProps['to']; name: string }) {
  return (
    <Link to={to} className="inline-flex min-h-11 items-center gap-2">
      <span aria-hidden className="rtl:-scale-x-100">
        ←
      </span>
      <span className="underline underline-offset-4">{name}</span>
    </Link>
  )
}
