import { useMutation } from '@tanstack/react-query'
import type { ColourPicture } from '@ziwishop/api-client'
import { useEffect, useId, useRef } from 'react'
import { useTranslations } from 'use-intl'
import { isBeingSaved } from '../lib/wrongFields'
import { pictureTakeAway, smallPicture } from './picturesQuery'

interface Props {
  productId: string
  picture: ColourPicture
  /** Whether the shop does not show the colour any more without this one. */
  isLastInShop: boolean
  onClose: (isGone: boolean) => void
}

/** Asks before a picture goes for good, with that picture beside the question. To keep it has the keyboard. */
export function TakeAwayQuestion({ productId, picture, isLastInShop, onClose }: Props) {
  const t = useTranslations()
  const sentence = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const { mutate, status, error } = useMutation(pictureTakeAway(productId))
  const isGoing = status === 'pending'
  const button = 'min-h-11 grow rounded border px-4 text-sm font-medium aria-disabled:opacity-60'

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={sentence}
      // While it goes away, Escape waits for the answer as well.
      onCancel={(event) => {
        if (isGoing) event.preventDefault()
      }}
      onClose={(event) => onClose(event.currentTarget.returnValue === 'gone')}
      className="m-auto w-[min(28rem,100%-2rem)] rounded border border-line bg-panel p-4 text-ink backdrop:bg-ink/40 md:p-6"
    >
      <div className="flex items-start gap-4">
        <img src={smallPicture(picture.id)} alt="" className="max-h-40 w-28 shrink-0 object-contain" />
        <div>
          <p id={sentence}>{t(isLastInShop ? 'Pictures.questionLast' : 'Pictures.question')}</p>
          <p role="status" className={`mt-2 text-sm ${status === 'error' ? 'text-problem' : 'text-ink-soft'}`}>
            {isGoing && t('InShop.working')}
            {status === 'error' && t(isBeingSaved(error.cause) ? 'Pictures.notTakenAway' : 'Pictures.notCertain')}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          aria-disabled={isGoing}
          onClick={() => {
            if (!isGoing) dialog.current?.close()
          }}
          className={`${button} border-ink bg-ink text-panel`}
        >
          {t('Pictures.keep')}
        </button>
        <button
          type="button"
          aria-disabled={isGoing}
          onClick={() => {
            if (!isGoing) mutate(picture.id, { onSuccess: () => dialog.current?.close('gone') })
          }}
          className={`${button} border-line hover:bg-page`}
        >
          {t('Pictures.confirm')}
        </button>
      </div>
    </dialog>
  )
}
