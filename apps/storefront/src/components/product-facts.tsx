import type { ShopProduct } from '@ziwishop/api-client'
import { getFormatter, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'

type Shares = ShopProduct['facts']['fabric']

interface Props extends Pick<ShopProduct, 'facts'> {
  /** Who wears the colour of this page in its pictures. */
  model: ShopProduct['colour']['model']
  /** The care, marked with its language where it came in the main one. */
  care: ReactNode
}

/** What is known about a piece besides its text: a line for each fact, and none for a fact that is missing. */
export async function ProductFacts({ facts, model, care }: Props) {
  const t = await getTranslations()
  const format = await getFormatter()

  // As on a label: "80% wool, 20% polyamide". The API gives the biggest share first.
  const asOnLabel = (shares: Shares) =>
    shares
      .map(({ name, percent }) =>
        t('Facts.share', {
          percent: format.number(percent / 100, { style: 'percent', numberingSystem: 'latn' }),
          fibre: name,
        }),
      )
      .join(t('Facts.and'))
  const lines = {
    fit: facts.fit && t(`Fit.${facts.fit}`),
    // The two signs keep a size in its own direction: "38-40" stays so in Arabic.
    model: model && t('Facts.wears', { height: String(model.height), size: `\u2068${model.size}\u2069` }),
    fabric: asOnLabel(facts.fabric),
    lining: asOnLabel(facts.lining),
    care,
    origin: facts.origin,
  }
  const known = (Object.keys(lines) as (keyof typeof lines)[]).filter((fact) => lines[fact])
  if (known.length === 0) return

  return (
    <section className="mt-6">
      <h2 className="font-text text-body">{t('Facts.title')}</h2>
      <dl className="mt-3">
        {known.map((fact) => (
          <Fact key={fact} title={t(`Facts.${fact}`)}>
            {lines[fact]}
          </Fact>
        ))}
      </dl>
    </section>
  )
}

/** One line of such a list: its title where the line starts, and beside it what is known. */
export function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-4 border-t border-line py-2.5 last:border-b">
      <dt className="text-muted">{title}</dt>
      {/* The care may have several lines. */}
      <dd className="col-span-2 text-pretty wrap-anywhere whitespace-pre-line">{children}</dd>
    </div>
  )
}
