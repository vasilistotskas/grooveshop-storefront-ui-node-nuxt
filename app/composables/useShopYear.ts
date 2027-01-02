import { shopYear } from '~~/shared/utils/shopDay'

/**
 * The year a footer's copyright writes, as the server wrote it.
 *
 * Never `shopYear()` in a component: the browser works it out again, and a
 * page rendered before the new year and opened after it, or on a device with a
 * wrong clock, then holds another text than its HTML.
 */
export const useShopYear = () => useState('shop-year', shopYear)
