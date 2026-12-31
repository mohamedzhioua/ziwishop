import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { Country, HomeNumbers as Numbers, PeriodNumbers } from '@ziwishop/api-client'
import { useFormatter, useTranslations } from 'use-intl'
import { piecesText } from '../lib/pieces'
import { priceText } from '../lib/price'
import { HomePart } from './HomePart'
import { countries, numbersQuery } from './homeQuery'

/** How one country sells. No currency is ever added to another one, so there is no number for all of them. */
export function HomeNumbers({ country = countries[0] }: { country?: Country }) {
  const t = useTranslations('Home')

  return (
    <HomePart id="home-numbers" title={t('numbers')} asked={useQuery(numbersQuery(country))} head={<Countries />}>
      {(numbers) => <FourNumbers numbers={numbers} />}
    </HomePart>
  )
}

/** Links, as the tabs of the orders are: "back" works, and one can be kept as a bookmark. */
function Countries() {
  const t = useTranslations()

  return (
    <nav aria-label={t('Home.country')} className="mt-1 border-b border-line">
      <ul className="flex flex-wrap gap-x-5">
        {countries.map((one, place) => (
          <li key={one}>
            <Link
              to="/"
              search={{ country: place === 0 ? undefined : one }}
              // Without this the first one would count as the open one beside each other.
              activeOptions={{ explicitUndefined: true }}
              className="-mb-px flex min-h-11 items-center border-b-2 border-transparent text-sm hover:border-line aria-[current=page]:border-ink aria-[current=page]:font-semibold"
            >
              {t(`Country.${one}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function FourNumbers({ numbers: { now, before } }: { numbers: Numbers }) {
  const t = useTranslations('Home')
  const format = useFormatter()
  const count = (number: number) => piecesText(format, number)
  const four = [
    { name: 'orders', now: now.orders, before: before.orders, text: count },
    { name: 'sales', ...amounts(now.sales, before.sales) },
    { name: 'average', ...amounts(now.average, before.average) },
    { name: 'pieces', now: now.pieces, before: before.pieces, text: count },
  ] as const

  function amounts(one: PeriodNumbers['average'], other: PeriodNumbers['average']) {
    const { currency } = now.sales
    const text = (amount: number) => priceText(format, { amount, currency })
    return { now: one && one.amount, before: other && other.amount, text }
  }
  /** A day has no hour here: read as the start of that day in London, and shown as that. */
  const days = ({ from, to }: PeriodNumbers) =>
    format.dateTimeRange(new Date(from), new Date(to), {
      dateStyle: 'medium',
      timeZone: 'UTC',
      numberingSystem: 'latn',
    })

  return (
    <>
      <p className="mt-3 text-sm text-ink-soft">
        {t('days', { days: days(now) })} {t('daysBefore', { days: days(before) })}
      </p>
      <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-x-4 gap-y-5">
        {four.map(({ name, now, before, text }) => (
          <div key={name}>
            <dt className="text-sm text-ink-soft">{t(name)}</dt>{' '}
            <dd>
              <span className="block text-lg font-semibold tabular-nums">
                {now === null ? t('noOrder') : text(now)}
              </span>{' '}
              <span className="block text-sm">{before ? t('before', { value: text(before) }) : t('noneBefore')}</span>
              {before !== null && before > 0 && now !== null && (
                <>
                  {' '}
                  <span className="block text-sm">{change(now, before)}</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ink-soft">{t('counts')}</p>
    </>
  )

  /** In words, and without a colour: whether more is good is for staff to say. Beside nothing there is no percentage. */
  function change(now: number, before: number) {
    if (now === before) return t('unchanged')
    const part = Math.abs(now - before) / before
    if (part < 0.005) return t('almostUnchanged')
    const percent = format.number(part, { style: 'percent', maximumFractionDigits: 0, numberingSystem: 'latn' })
    return t(now > before ? 'higher' : 'lower', { percent })
  }
}
