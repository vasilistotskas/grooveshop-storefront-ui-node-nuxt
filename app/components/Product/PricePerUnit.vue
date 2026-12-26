<script setup lang="ts">
/**
 * What a kilogram, a litre, a metre and so on of the product costs, beside
 * its price: «8,67 €/λίτρο». One component for every design.
 *
 * The law (Directive 98/6/EC; decision 91354/2017 art. 2Δ) wants it wherever
 * a price is offered, in bold and as large as the price: the caller gives it
 * the price's own classes, and `priorClass` those of the struck-through one.
 * A reduction shows both amounts (art. 78 par. 2). Django's
 * `docs/price-per-unit.md` quotes the rules. The line may break after the
 * slash and nowhere else, so it is never cut.
 *
 * A screen reader hears words in place of the signs: "8.67 euros per litre".
 */
defineOptions({ inheritAttrs: false })

defineProps<{
  amount: number
  /** The struck-through price for one unit, where that price is shown. */
  priorAmount?: number
  per: ReferenceUnitEnum
  priorClass?: string
}>()

const { t, n } = useStoreI18n('components/Product/PricePerUnit')

// Hidden from the eye, and in the flow: out of it (`absolute`), it would leave
// a carousel that clips its slides and let the page scroll sideways. `me-0`:
// its 1px box and the one margin left add nothing to the line.
const SAID = 'sr-only static! me-0! inline-block'

const inWords = (amount: number) => n(amount, { key: 'currency', currencyDisplay: 'name' })
</script>

<template>
  <span
    class="flex flex-wrap items-baseline gap-x-2 font-bold"
    v-bind="$attrs"
    data-slot="price-per-unit"
  >
    <span>
      <span aria-hidden="true">{{ t(`short.${per}`, { price: n(amount, 'currency') }) }}</span>
      <span :class="SAID">{{ t(`said.${per}`, { price: inWords(amount) }) }}</span>
    </span>
    <span
      v-if="priorAmount !== undefined"
      class="font-normal"
      :class="priorClass"
    >
      <s aria-hidden="true">{{ t(`short.${per}`, { price: n(priorAmount, 'currency') }) }}</s>
      <span :class="SAID">{{ t('instead_of', { price: t(`said.${per}`, { price: inWords(priorAmount) }) }) }}</span>
    </span>
  </span>
</template>

<i18n lang="yaml">
el:
  instead_of: 'αντί για {price}'
  short:
    kg: '{price}/κιλό'
    l: '{price}/λίτρο'
    m: '{price}/μέτρο'
    m2: '{price}/m²'
    m3: '{price}/m³'
    wash: '{price}/πλύση'
    dose: '{price}/δόση'
    piece: '{price}/τεμάχιο'
  said:
    kg: '{price} ανά κιλό'
    l: '{price} ανά λίτρο'
    m: '{price} ανά μέτρο'
    m2: '{price} ανά τετραγωνικό μέτρο'
    m3: '{price} ανά κυβικό μέτρο'
    wash: '{price} ανά πλύση'
    dose: '{price} ανά δόση'
    piece: '{price} ανά τεμάχιο'
en:
  instead_of: 'instead of {price}'
  short:
    kg: '{price}/kg'
    l: '{price}/litre'
    m: '{price}/metre'
    m2: '{price}/m²'
    m3: '{price}/m³'
    wash: '{price}/wash'
    dose: '{price}/dose'
    piece: '{price}/piece'
  said:
    kg: '{price} per kilogram'
    l: '{price} per litre'
    m: '{price} per metre'
    m2: '{price} per square metre'
    m3: '{price} per cubic metre'
    wash: '{price} per wash'
    dose: '{price} per dose'
    piece: '{price} per piece'
</i18n>
