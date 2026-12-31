import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { HomeTasks as Tasks } from '@ziwishop/api-client'
import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { HomePart } from './HomePart'
import { tasksQuery } from './homeQuery'

/** What waits for staff. Each line leads to the page where it is done, and the number is the one of that page. */
export function HomeTasks() {
  const t = useTranslations('Home')

  return (
    <HomePart id="home-tasks" title={t('tasks')} asked={useQuery(tasksQuery)}>
      {(tasks) => <TaskList tasks={tasks} />}
    </HomePart>
  )
}

/** Buyers who wait come first. */
function TaskList({ tasks: { toConfirm, mailGivenUp, lowStock, withoutRule } }: { tasks: Tasks }) {
  const t = useTranslations()
  if (toConfirm + mailGivenUp + lowStock + withoutRule.length === 0) {
    return <p className="mt-3 text-sm">{t('Home.nothing')}</p>
  }

  return (
    <ul className="mt-2 text-sm">
      {toConfirm > 0 && (
        <Task about={t('Home.toConfirmAbout')}>
          <Link to="/orders" search={{ tab: 'to-confirm' }} className={link}>
            {t('Home.toConfirm', { count: toConfirm })}
          </Link>
        </Task>
      )}
      {mailGivenUp > 0 && (
        <Task about={t('Home.mailGivenUpAbout')}>
          <Link to="/orders" search={{ mail: 'given-up' }} className={link}>
            {t('Home.mailGivenUp', { count: mailGivenUp })}
          </Link>
        </Task>
      )}
      {lowStock > 0 && (
        <Task about={t('Home.lowStockAbout')}>
          <Link to="/products/low-stock" className={link}>
            {t('Home.lowStock', { count: lowStock })}
          </Link>
        </Task>
      )}
      {withoutRule.length > 0 && (
        <Task about={withoutRule.map((country) => t(`Country.${country}`)).join(' – ')}>
          <Link to="/settings" className={link}>
            {t('Home.withoutRule', { count: withoutRule.length })}
          </Link>
        </Task>
      )}
    </ul>
  )
}

const link = 'flex min-h-11 w-fit items-center py-2 text-base font-medium underline underline-offset-4'

const Task = ({ about, children }: { about: string; children: ReactNode }) => (
  <li className="border-t border-line pt-1 pb-3 first:border-t-0 last:pb-0">
    {children} <p className="text-ink-soft">{about}</p>
  </li>
)
