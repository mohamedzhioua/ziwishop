import { useQuery } from '@tanstack/react-query'
import type { ColourPicture, FieldCode, Language } from '@ziwishop/api-client'
import { useState } from 'react'
import { useLocale, useTranslations } from 'use-intl'
import { AddPictures } from './AddPictures'
import { mainFirst } from './languages'
import { smallPicture } from './picturesQuery'
import { productQuery, type SentColour, type SentProduct } from './productQuery'
import { SortedRows } from './SortedRows'
import { TakeAwayQuestion } from './TakeAwayQuestion'
import { TextField } from './TextField'

interface Props {
  /** Every id in here begins with it. */
  id: string
  product: SentProduct
  colour: SentColour
  mainLanguage: Language
  /** The same pictures, as the last save sent them. */
  sent?: ColourPicture[]
  /** What was wrong in them at a path such as `/1/texts/0/text`. */
  reason: (path: string) => FieldCode | undefined
  /** Their order and their texts belong to the save of the product. `next` gets the keyboard. */
  onChange: (pictures: ColourPicture[], next?: string) => void
}

/**
 * The pictures of one colour in the order of the shop. To add one and to take one away are actions of their own. The order
 * and the texts go with the save of the product.
 */
export function ColourPictures(props: Props) {
  const t = useTranslations('Pictures')
  const { id, product, colour } = props

  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm">{t('title')}</legend>
      {product.id && colour.id ? (
        <SavedPictures {...props} id={`${id}-pictures`} productId={product.id} colourId={colour.id} />
      ) : (
        <p className="mt-1 text-sm text-ink-soft">{t('saveFirst')}</p>
      )}
    </fieldset>
  )
}

function SavedPictures(props: Props & { productId: string; colourId: string }) {
  const { id, productId, colourId, product, colour, mainLanguage, sent, reason, onChange } = props
  const t = useTranslations('Pictures')
  const reader = useLocale()
  const { data: stored } = useQuery({ ...productQuery(productId), enabled: false })
  // The picture whose texts stand open, and the one that somebody wants to take away.
  const [opened, setOpened] = useState<string>()
  const [asked, setAsked] = useState<{ picture: ColourPicture; isLastInShop: boolean }>()
  const { pictures = [] } = colour
  const isInShop = stored?.state === 'in-shop' && colour.missing?.length === 0
  const textIn = ({ texts }: ColourPicture, language: Language) =>
    texts.find((text) => text.language === language)?.text
  const nameIn = ({ texts }: SentProduct | SentColour, language: Language) =>
    texts.find((text) => text.language === language)?.name ??
    texts.find((text) => text.language === mainLanguage)?.name ??
    ''

  return (
    <>
      {pictures.length > 0 && <p className="mt-1 mb-2 text-sm text-ink-soft">{t('about')}</p>}
      <SortedRows
        texts="Pictures"
        id={id}
        rows={pictures}
        change={onChange}
        className="grid grid-cols-2 gap-3 *:has-[input]:col-span-full md:grid-cols-4"
      >
        {(picture, at, buttons) => {
          const place = at + 1
          const sentAt = sent?.findIndex((one) => one.id === picture.id) ?? -1
          const before = sent?.[sentAt]
          const texts = mainFirst(picture.texts, mainLanguage).map((text) => {
            const nth = picture.texts.indexOf(text)
            return { text, nth, code: before?.texts[nth] === text ? reason(`/${sentAt}/texts/${nth}/text`) : undefined }
          })
          const isOpen = opened === picture.id || texts.some(({ code }) => code)
          return (
            <div className="has-[input]:md:flex has-[input]:md:gap-4">
              <div className="w-full max-w-40">
                <img
                  src={smallPicture(picture.id)}
                  width={picture.width}
                  height={picture.height}
                  alt={textIn(picture, reader) || t('picture', { place })}
                  loading="lazy"
                  className="aspect-3/4 w-full rounded border border-line bg-panel object-contain"
                />
                <div className="mt-1 flex justify-between">
                  {buttons}
                  <button
                    type="button"
                    aria-label={t('takeAway', { place })}
                    onClick={() => setAsked({ picture, isLastInShop: isInShop && pictures.length === 1 })}
                    className="size-11 rounded border border-line hover:bg-panel"
                  >
                    ×
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={t('textOf', { place })}
                  aria-expanded={isOpen}
                  onClick={() => setOpened(isOpen ? undefined : picture.id)}
                  className="min-h-11 text-sm underline underline-offset-4"
                >
                  {t('text')}
                </button>
              </div>
              {isOpen && (
                <div className="grow">
                  <p className="text-sm text-ink-soft">{t('textAbout')}</p>
                  {texts.map(({ text, nth, code }) => (
                    <TextField
                      key={text.language}
                      id={`${id}-${at}-${text.language}`}
                      language={text.language}
                      value={text.text}
                      isMain={false}
                      isMissing={false}
                      hint={
                        text.text?.trim()
                          ? undefined
                          : t('withoutText', {
                              name: `\u2068${nameIn(product, text.language)} – ${nameIn(colour, text.language)}\u2069`,
                            })
                      }
                      reason={code}
                      onChange={(value) => {
                        // A reason opened it, and goes away with this change. The field stays.
                        setOpened(picture.id)
                        onChange(
                          pictures.with(at, { ...picture, texts: picture.texts.with(nth, { ...text, text: value }) }),
                        )
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        }}
      </SortedRows>
      <AddPictures id={id} productId={productId} colourId={colourId} haveChanged={reason('') === 'changed'} />
      {asked && (
        <TakeAwayQuestion
          productId={productId}
          {...asked}
          onClose={(isGone) => {
            setAsked(undefined)
            // The button that was pressed is gone too.
            if (isGone) document.getElementById(`${id}-files`)?.focus()
          }}
        />
      )}
    </>
  )
}
