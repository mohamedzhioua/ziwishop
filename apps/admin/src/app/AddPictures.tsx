import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ChangeEvent } from 'react'
import { useTranslations } from 'use-intl'
import { forgetAnswered, NotAdded, pictureSend, sentFiles } from './picturesQuery'
import { productQuery } from './productQuery'

interface Props {
  /** Every id in here begins with it. */
  id: string
  productId: string
  colourId: string
  /** Whether a save was refused because the pictures are not the ones that it named. */
  haveChanged: boolean
}

/** The kinds of files that the API takes. It judges each file itself; this only sorts them in the window of the computer. */
const KINDS = 'image/jpeg,image/png,image/webp'

/** The field for the pictures of one colour. What is chosen goes out at once, one file after the other. */
export function AddPictures({ id, productId, colourId, haveChanged }: Props) {
  const t = useTranslations()
  const client = useQueryClient()
  const { mutate } = useMutation(pictureSend(productId, colourId))
  // Whether the pictures above are those of now. Only the page of the product asks for them by itself.
  const { isError: areOld, refetch } = useQuery({ ...productQuery(productId), enabled: false })
  const files = useMutationState({
    filters: { mutationKey: sentFiles(productId, colourId) },
    select: ({ state: { variables, status, isPaused, error } }) => ({
      // A name can be written in the other direction than the sentence. These two signs keep it apart.
      name: `\u2068${(variables as File).name}\u2069`,
      status,
      isPaused,
      reason: error instanceof NotAdded ? error.reason : undefined,
    }),
  })
  const total = files.length
  const answered = files.filter(({ status }) => status !== 'pending')
  const added = answered.filter(({ status }) => status === 'success').length
  const isSending = files.some(({ status, isPaused }) => status === 'pending' && !isPaused)
  const isUncertain = haveChanged || files.some(({ reason }) => reason === 'lost')

  function send({ target }: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(target.files ?? [])
    // The same file can be chosen again.
    target.value = ''
    forgetAnswered(client, productId, colourId)
    for (const file of chosen) mutate(file)
  }

  return (
    <>
      {/* The field of the browser lies over the whole box and cannot be seen: its own words are not in our languages. A file
          that is dropped onto the box lands in it. */}
      <div className="relative mt-3 rounded border border-dashed border-ink-soft p-4 text-center outline-offset-2 outline-ink hover:bg-panel has-focus-visible:outline-2 has-aria-invalid:border-problem">
        <p id={`${id}-add`} className="font-medium">
          {t('Pictures.add')}
        </p>
        <p id={`${id}-kinds`} className="mt-1 text-sm text-ink-soft">
          {t('Pictures.kinds')}
        </p>
        <input
          id={`${id}-files`}
          type="file"
          multiple
          accept={KINDS}
          title={t('Pictures.add')}
          aria-labelledby={`${id}-add`}
          aria-invalid={haveChanged}
          aria-describedby={`${id}-kinds${haveChanged ? ` ${id}-wrong` : ''}`}
          onChange={send}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      {haveChanged && (
        <p id={`${id}-wrong`} className="mt-1.5 text-sm text-problem">
          {t('Pictures.changed')}
        </p>
      )}
      <p role="status" className="mt-1.5 text-sm text-ink-soft">
        {total > 0 &&
          (answered.length === total
            ? t('Pictures.added', { added, total })
            : isSending
              ? t('Pictures.sending', { nth: answered.length + 1, total })
              : t('Pictures.waiting'))}
      </p>
      {/* Each one is read out when it comes, and not all of them again. */}
      <ul aria-live="polite" className="text-sm text-problem">
        {answered.map(
          ({ name, reason }, at) =>
            reason && (
              <li key={at} className="mt-1 wrap-anywhere">
                {t(`Pictures.${reason}`, { name })}
              </li>
            ),
        )}
      </ul>
      {isUncertain && areOld && (
        <div role="alert" className="mt-1 text-sm text-problem">
          <p>{t('Pictures.old')}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 min-h-11 rounded border border-line px-4 font-medium text-ink hover:bg-panel"
          >
            {t('List.tryAgain')}
          </button>
        </div>
      )}
    </>
  )
}
