import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { CustomerList } from '@ziwishop/api-client'
import { useRef, type SubmitEvent } from 'react'
import { useTranslations } from 'use-intl'
import { customersQuery, searchedQuery } from './customersQuery'
import { CustomersTable } from './CustomersTable'
import { List } from './List'

/** Everybody who bought, whoever ordered last first, and a search by name or e-mail address. */
export function CustomersPage({ page }: { page?: number }) {
  const t = useTranslations('Customers')
  const all = useTranslations()
  const client = useQueryClient()
  const navigate = useNavigate()
  const field = useRef<HTMLInputElement>(null)
  const { data: searched } = useQuery(searchedQuery)
  const list = useQuery(customersQuery(searched, page))

  function find(search: string | null) {
    client.setQueryData(searchedQuery.queryKey, search)
    // What was found begins on its first page.
    void navigate({ to: '/customers', search: {} })
  }

  function whyEmpty({ customers, total }: CustomerList) {
    if (customers.length > 0) return undefined
    if (total > 0) return t('empty')
    return t(searched === null ? 'none' : 'noneFound')
  }

  return (
    <>
      <h1 id="customers" className="text-xl font-semibold">
        {all('Menu.customers')}
      </h1>
      <p className="mt-2 max-w-2xl text-ink-soft">{t('about')}</p>
      <form
        role="search"
        onSubmit={(event: SubmitEvent) => {
          event.preventDefault()
          find(field.current!.value.trim() || null)
        }}
        // Without this the browser keeps what was typed.
        autoComplete="off"
        className="mt-3 max-w-md"
      >
        <label htmlFor="customer-search" className="text-sm">
          {t('search')}
        </label>
        <div className="mt-1 flex gap-2">
          <input
            ref={field}
            id="customer-search"
            type="search"
            dir="auto"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={searched ?? ''}
            className="min-h-11 min-w-0 flex-1 rounded border border-line bg-panel px-3"
          />
          <button type="submit" className="min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-panel">
            {all('Orders.find')}
          </button>
        </div>
      </form>
      {searched !== null && (
        <button
          type="button"
          onClick={() => {
            field.current!.value = ''
            field.current!.focus()
            find(null)
          }}
          className="flex min-h-11 items-center underline underline-offset-4"
        >
          {t('showAll')}
        </button>
      )}
      <List list={list} to="/customers" empty={list.data && whyEmpty(list.data)}>
        {({ customers }) => <CustomersTable customers={customers} />}
      </List>
    </>
  )
}
