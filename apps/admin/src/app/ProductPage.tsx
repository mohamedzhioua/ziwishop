import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { AdminProduct, ProblemDetails } from '@ziwishop/api-client'
import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { wrongFields } from '../lib/wrongFields'
import { categoriesQuery } from './categoriesQuery'
import { collectionsQuery } from './collectionsQuery'
import { factsQuery } from './factsQuery'
import { Form } from './Form'
import { FormPage } from './FormPage'
import { languages, type Language } from './languages'
import { LowLevels } from './LowLevels'
import { Name } from './Name'
import { ProductCategories } from './ProductCategories'
import { ProductCollections } from './ProductCollections'
import { ProductColours } from './ProductColours'
import { ProductFacts } from './ProductFacts'
import { ProductInShop } from './ProductInShop'
import { withPicturesOfNow } from './pictures'
import { PicturesOnTheWay } from './PicturesOnTheWay'
import { mainLanguageQuery, productQuery, productSave, type SentProduct } from './productQuery'
import { ProductSizeGuide } from './ProductSizeGuide'
import { ProductStock } from './ProductStock'
import { ProductTexts } from './ProductTexts'
import { sizeGuidesQuery } from './sizeGuidesQuery'
import { sizesQuery } from './sizesQuery'
import { UnknownPage } from './UnknownPage'

/**
 * The page of one product. Each part of it is a component of its own, and one save carries them all. The stock and
 * its low levels have a form of their own, and a picture that comes or goes is an action beside it.
 */
export function ProductPage({ id }: { id: string }) {
  const t = useTranslations()
  const asked = useQuery(productQuery(id))
  const sizes = useQuery(sizesQuery)
  const categories = useQuery(categoriesQuery)
  const collections = useQuery(collectionsQuery)
  const choices = useQuery(factsQuery)
  const guides = useQuery(sizeGuidesQuery)
  const product = asked.data
  // The stock stays with what was typed there, while the form above it throws its own away and asks again.
  const [known, setKnown] = useState(product)
  if (product && product !== known) setKnown(product)
  if (!product && isUnknown(asked.error)) return <UnknownPage />

  return (
    <>
      <FormPage
        title={product ? <Name {...product} /> : t('Product.title')}
        asked={[asked, sizes, categories, collections, choices, guides]}
        queryKey={productQuery(id).queryKey}
        failed={t('Page.failed')}
      >
        {(openAgain) => {
          if (!product || !sizes.data || !categories.data || !collections.data || !choices.data || !guides.data) return
          const { id, version, texts, colours, facts, sizeGuideId, stock, mainLanguage, currencies } = product
          return (
            <>
              {stock.length > 0 && (
                <a href="#stock" className="inline-flex min-h-11 items-center underline underline-offset-4">
                  {t('Stock.title')}
                </a>
              )}
              <Form
                // Only what a save sends. Whether it is in the shop, and its pieces, can change while somebody types.
                stored={{
                  id,
                  version,
                  texts,
                  colours,
                  categories: product.categories,
                  collections: product.collections,
                  facts,
                  sizeGuideId,
                }}
                saving={productSave}
                withNow={withPicturesOfNow}
                onDiscard={openAgain}
                className="max-w-2xl xl:max-w-248"
              >
                {(form) => (
                  <div className="xl:grid xl:grid-cols-[minmax(0,42rem)_18rem] xl:items-start xl:gap-8">
                    <div>
                      <ProductTexts {...form} mainLanguage={mainLanguage} />
                      <ProductCategories {...form} list={categories.data} />
                      <ProductCollections {...form} list={collections.data} />
                      <ProductColours
                        {...form}
                        mainLanguage={mainLanguage}
                        currencies={currencies}
                        sizes={sizes.data.sizes}
                      />
                      <ProductSizeGuide {...form} list={guides.data} />
                      <ProductFacts {...form} mainLanguage={mainLanguage} choices={choices.data} />
                    </div>
                    <ProductInShop product={product} unsaved={form.unsaved} onOpenNew={openAgain} />
                  </div>
                )}
              </Form>
            </>
          )
        }}
      </FormPage>
      <PicturesOnTheWay productId={id} />
      {/* Not before the form above is there, or it would push them away from whoever came for them. */}
      {known &&
        known.stock.length > 0 &&
        sizes.data &&
        categories.data &&
        collections.data &&
        choices.data &&
        guides.data && (
          <>
            <ProductStock product={known} sizes={sizes.data.sizes} />
            <LowLevels product={known} sizes={sizes.data.sizes} />
          </>
        )}
    </>
  )
}

/** Nobody has typed yet. All three languages stand there, because a save names each of them. The rest comes on its own page. */
const newProduct: SentProduct = {
  texts: (Object.keys(languages) as Language[]).map((language) => ({ language, name: null, description: null })),
  colours: [],
  categories: [],
  collections: [],
  sizeGuideId: null,
}

/** Its name is enough to keep a new product. Then its own page opens. */
export function NewProductPage() {
  const t = useTranslations()
  const navigate = useNavigate()
  const asked = useQuery(mainLanguageQuery)
  const mainLanguage = asked.data

  function openPageOf({ id }: AdminProduct) {
    // It takes the place of this page: "back" then leads to the list, not to an empty form.
    const opened = navigate({ to: '/products/$id', params: { id }, replace: true })
    // The button that was pressed is gone. The keyboard begins again at the title.
    void opened.then(() => document.querySelector('h1')?.focus())
  }

  return (
    <FormPage title={t('Product.new')} asked={[asked]} queryKey={mainLanguageQuery.queryKey} failed={t('Page.failed')}>
      {(openAgain) =>
        mainLanguage && (
          <Form
            stored={newProduct}
            saving={productSave}
            isNew
            onSaved={openPageOf}
            onDiscard={openAgain}
            className="max-w-2xl"
          >
            {(form) => <ProductTexts {...form} mainLanguage={mainLanguage} />}
          </Form>
        )
      }
    </FormPage>
  )
}

/** The API has no product with the id in the address, or says that it is no id at all. */
const isUnknown = (error: unknown) =>
  (error as Partial<ProblemDetails> | null)?.status === 404 || wrongFields(error).length > 0
