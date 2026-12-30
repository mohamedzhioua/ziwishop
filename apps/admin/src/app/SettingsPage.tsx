import { useQuery } from '@tanstack/react-query'
import type { CheckoutBlock, CountrySettings } from '@ziwishop/api-client'
import { useState } from 'react'
import { useFormatter, useTranslations } from 'use-intl'
import { CostField } from './CostField'
import { Form, type FormFields } from './Form'
import { FormPage } from './FormPage'
import { NumberField } from './NumberField'
import { settingsQuery, settingsSave, typedRule, type TypedCost, type TypedRule } from './settingsQuery'

/** What to say of each reason why nobody can buy in a country. */
const blocks: Record<CheckoutBlock, 'noRule' | 'noWay'> = { 'no-delivery': 'noRule', 'no-way-to-pay': 'noWay' }

/** What each country asks for a delivery and a return. Each one is a form of its own, with a save of its own. */
export function SettingsPage() {
  const t = useTranslations()
  const settings = useQuery(settingsQuery)

  return (
    <FormPage
      back={null}
      title={t('Menu.settings')}
      about={t('Settings.about')}
      asked={[settings]}
      queryKey={settingsQuery.queryKey}
      failed={t('Page.failed')}
    >
      {() =>
        settings.data?.countries.map((one) => (
          <CountryPart key={one.country} settings={one} ask={async () => (await settings.refetch()).isSuccess} />
        ))
      }
    </FormPage>
  )
}

/** `ask` gets the settings of now, and says whether they came. */
function CountryPart({ settings, ask }: { settings: CountrySettings; ask: () => Promise<boolean> }) {
  const t = useTranslations()
  const format = useFormatter()
  const [opened, setOpened] = useState(1)
  const { country, taxRate, waysToPay, noCheckout } = settings
  const name = t(`Country.${country}`)
  const title = `settings-${country}`
  const isClosed = noCheckout.length > 0
  // The API can be newer than this page, and know a reason that has no words here yet.
  const reasons = noCheckout
    .filter((block) => Object.hasOwn(blocks, block))
    .map((block) => t(`Settings.${blocks[block]}`))

  /** A new form, once it is there what this country asks now. Until then, and when it does not come, all that is typed stays. */
  async function openAgain() {
    const isThere = await ask()
    if (isThere) {
      setOpened((before) => before + 1)
      // The form with the button that was pressed goes. The keyboard begins again at the title.
      document.getElementById(title)?.focus()
    }
    return isThere
  }

  return (
    <section aria-labelledby={title} className="mt-10 max-w-2xl">
      <h2 id={title} tabIndex={-1} className="text-lg font-semibold">
        {name}
      </h2>
      {/* A save can change it, so a screen reader reads it out. */}
      <div role="status" className="mt-1">
        <p className={isClosed ? 'text-waiting' : 'text-ok'}>{t(isClosed ? 'Settings.closed' : 'Settings.open')}</p>
        {reasons.map((text) => (
          <p key={text} className="text-ink-soft">
            {text}
          </p>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        <dt className="text-ink-soft">{t('Settings.taxRate')}</dt>
        <dd>{format.number(taxRate / 100, { style: 'percent', maximumFractionDigits: 2, numberingSystem: 'latn' })}</dd>
        <dt className="text-ink-soft">{t('Settings.waysToPay')}</dt>
        <dd>{waysToPay.length > 0 ? format.list(waysToPay.map((way) => t(`WayToPay.${way}`))) : t('Settings.none')}</dd>
      </dl>
      <Form
        key={opened}
        stored={typedRule(settings)}
        saving={settingsSave(country)}
        words={{
          question: t('Settings.question', { country: name }),
          changed: t('Settings.changed', { country: name }),
          notOpened: t('Settings.notOpened', { country: name }),
        }}
        onDiscard={openAgain}
        className="max-w-2xl"
      >
        {(form) => <RuleFields {...form} id={title} />}
      </Form>
    </section>
  )
}

/** The four values. `id` begins every id in here. */
function RuleFields({ id, values: rule, change, sent, wrong }: FormFields<TypedRule> & { id: string }) {
  const t = useTranslations()
  const { delivery, freeFrom, isNeverFree, returnDays, typedDays } = rule
  const { currency } = delivery
  // Kept beside the values, because a save does not send it: chosen again, "never" is no change.
  const [beforeNever, setBeforeNever] = useState<TypedCost>({ currency, amount: null })
  /** What the API said of this value or of a part of it. */
  const codeAt = (field: string) => wrong.find((one) => `${one.field}/`.startsWith(`/${field}/`))?.code

  /** A reason belongs to the value that was sent, and goes away when that one is changed. */
  const cost = (field: 'delivery' | 'freeFrom' | 'returnFee') => {
    const isSent =
      sent?.[field].typed === rule[field].typed &&
      sent?.[field].amount === rule[field].amount &&
      (field !== 'freeFrom' || sent?.isNeverFree === isNeverFree)
    return {
      id: `${id}-${field}`,
      label: t(`Settings.${field}`, { currency }),
      value: rule[field],
      reason: isSent ? codeAt(field) : undefined,
      onChange: (value: TypedCost) => change({ ...rule, [field]: value }),
    }
  }
  const neverFree = () => {
    if (!isNeverFree) setBeforeNever(freeFrom)
    change({ ...rule, isNeverFree: !isNeverFree, freeFrom: isNeverFree ? beforeNever : { currency, amount: null } })
  }
  const areDaysSent = sent?.returnDays === returnDays && sent.typedDays === typedDays

  return (
    <div className="grid gap-5">
      <CostField {...cost('delivery')} about={t('Settings.aboutDelivery')} />
      <CostField
        {...cost('freeFrom')}
        isOff={isNeverFree}
        about={t('Settings.aboutFreeFrom')}
        // Not "or 0 if it is free", as at the other two: 0 makes every delivery free.
        notAnAmount="notFreeFrom"
        // It is allowed. But whoever wants no free delivery types 0 here too, and then every delivery costs nothing.
        warning={freeFrom.amount === 0 && delivery.amount ? t('Settings.alwaysFree') : undefined}
      >
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={isNeverFree} onChange={neverFree} className="size-5 shrink-0 accent-ink" />
          {t('Settings.neverFree')}
        </label>
      </CostField>
      <div className="md:max-w-52">
        <NumberField
          id={`${id}-days`}
          label={t('Settings.returnDays')}
          value={returnDays}
          typed={typedDays}
          reason={areDaysSent && codeAt('returnDays') ? t('Settings.notDays') : undefined}
          onChange={(returnDays, typedDays) => change({ ...rule, returnDays, typedDays })}
        />
      </div>
      <CostField {...cost('returnFee')} about={t('Settings.aboutReturnFee')} />
    </div>
  )
}
