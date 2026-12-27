import type { PricePerUnit } from '~~/shared/openapi/types.gen'
import { shopperPricing } from '~~/shared/utils/productPrice'

type WholesaleRow = { finalPrice: string, pricePerUnit?: PricePerUnit | null } | undefined

/**
 * `useB2BPricing` as a component sees it, answering from *rowOf*: the
 * wholesale row of a product, or none. The prices are the real rule's
 * (`shared/utils/productPrice.ts`); *promotionsCombine* is the store's
 * setting, off by default as it is there.
 */
export function wholesalePricing(
  rowOf: (productId: number) => WholesaleRow,
  { promotionsCombine = () => false, register = () => {} }: {
    promotionsCombine?: () => boolean
    register?: (productIds: number | number[]) => void
  } = {},
) {
  // The wire type is a number; a string shows the rule reads either.
  const row = (productId: number) => rowOf(productId) as unknown as { finalPrice: number, pricePerUnit?: PricePerUnit | null } | undefined
  return {
    register,
    isWholesale: (productId: number) => row(productId) !== undefined,
    pricingOf: (productId: number, product: Parameters<typeof shopperPricing>[0]) =>
      shopperPricing(product, row(productId), promotionsCombine()),
  }
}
