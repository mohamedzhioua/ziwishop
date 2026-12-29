import { createFileRoute } from '@tanstack/react-router'
import { ProductsImportPage } from '../app/ProductsImportPage'

export const Route = createFileRoute('/products_/import')({ component: ProductsImportPage })
