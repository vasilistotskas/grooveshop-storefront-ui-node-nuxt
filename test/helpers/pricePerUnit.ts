import type { VueWrapper } from '@vue/test-utils'

/** What each price per unit a component draws says to a screen reader, in reading order: «8,00 ευρώ ανά λίτρο». */
export const pricesPerUnit = (wrapper: Pick<VueWrapper, 'findAll'>) =>
  wrapper.findAll('[data-slot="price-per-unit"] .sr-only').map(said => said.text().replaceAll('\u00A0', ' '))
