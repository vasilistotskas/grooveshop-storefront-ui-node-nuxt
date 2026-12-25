<script lang="ts" setup>
/**
 * A round seal in place of an icon: a disc in the store's primary tint with a
 * dashed ring, holding the first letter of a title or its number, a Greek
 * numeral (α΄ β΄ γ΄ …) on a Greek page. Decoration: the title says the word and
 * the list says the order, so assistive technology is told neither twice.
 */
const props = defineProps<{
  marker: FeatureMarker
  title: string
  /** The item's place in its list, from 0. */
  index: number
}>()

const { t } = useStoreI18n('components/PageSection/Seal')

/** How many numerals the texts hold: as many items as a features grid takes. */
const NUMERALS = 12

const text = computed(() => {
  // By the Greek rules, which drop the accent, on every page: a Greek title may stand untranslated on another one, and other letters capitalise alike.
  if (props.marker === 'letter') return Array.from(props.title.trim())[0]?.toLocaleUpperCase('el') ?? ''
  const place = props.index + 1
  return place <= NUMERALS ? t(`numerals.${place}`) : String(place)
})
</script>

<template>
  <span
    aria-hidden="true"
    class="flex size-20 shrink-0 items-center justify-center rounded-full"
    :class="bandGroundClass('primary')"
  >
    <span
      class="
        flex size-16.5 items-center justify-center rounded-full border-[1.5px]
        border-dashed border-current font-display font-bold italic
      "
      :class="marker === 'letter' ? 'text-[32px]' : 'text-[26px]'"
    >{{ text }}</span>
  </span>
</template>

<i18n lang="yaml">
el:
  numerals:
    '1': α΄
    '2': β΄
    '3': γ΄
    '4': δ΄
    '5': ε΄
    '6': στ΄
    '7': ζ΄
    '8': η΄
    '9': θ΄
    '10': ι΄
    '11': ια΄
    '12': ιβ΄
en:
  numerals:
    '1': '1'
    '2': '2'
    '3': '3'
    '4': '4'
    '5': '5'
    '6': '6'
    '7': '7'
    '8': '8'
    '9': '9'
    '10': '10'
    '11': '11'
    '12': '12'
</i18n>
