import { ValueField, type ValueFieldProps } from './ValueField'

/** One value of a variant, in a cell of a table of sizes. Its column and its row are its name. */
export function VariantField({ className = '', ...field }: ValueFieldProps & { className?: string }) {
  return (
    <td className={`min-w-0 py-1 ${className}`}>
      {field.currency && (
        <span aria-hidden className="text-xs text-ink-soft @xl:hidden">
          {field.currency}
        </span>
      )}
      <ValueField {...field} />
    </td>
  )
}
