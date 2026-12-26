<script lang="ts" setup>
/**
 * The number field of the editor. The library takes the sign of the thousands
 * out of what is typed, so in Greek "1.5" would be 15 without a word: what is
 * written is read here first (`writtenNumber`), and what cannot be taken is
 * refused with the reason, the number before it kept. The library is not asked
 * about each key: it would swallow the ones it does not know, without a word too.
 */
const props = defineProps<{
  value: number | undefined
  min?: number
  max?: number
  step?: number
  /** Whether it takes whole numbers only. */
  integer: boolean
  disabled: boolean
}>()

const emit = defineEmits<{
  update: [value: number | undefined]
}>()

const { t, locale } = useStoreI18n('components/Builder/NumberInput')

/** As many decimals as a merchant types; the library's own default would round them to three. With no mark for thousands, which would make "1500" the unclear "1.500". */
const FORMAT: Intl.NumberFormatOptions = { maximumFractionDigits: 10, useGrouping: false }
const mark = computed(() => new Intl.NumberFormat(locale.value).formatToParts(0.5).find(({ type }) => type === 'decimal')!.value)
const written = (value: number | undefined) => value === undefined ? '' : new Intl.NumberFormat(locale.value, FORMAT).format(value)

const refused = ref<string>()
/** Why what is typed is not taken, if it is not. */
function reasonOf(typed: string, value: number | undefined): string | undefined {
  if (mayBeThousands(typed)) return t(props.integer ? 'refused.wholeUnclear' : 'refused.unclear', { typed, ...twoReadings(typed, mark.value) })
  if (props.integer && !Number.isInteger(value)) return t('refused.whole', { typed })
  return value === undefined ? t('refused.number', { typed }) : undefined
}

/**
 * Puts what is typed as the library reads it, before the library reads it: at
 * the end of the typing, and before a key, a button or the wheel counts on from it.
 */
function read({ target, currentTarget }: Event): void {
  const input = (currentTarget as HTMLElement).querySelector('input')!
  const typed = input.value.trim()
  if (typed === '' || typed === written(props.value) || (target !== input && !(target as Element).closest('button'))) return
  const value = writtenNumber(typed)
  refused.value = reasonOf(typed, value)
  input.value = written(refused.value === undefined ? value : props.value)
}
const KEYS = ['Enter', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown']
function onKey(event: KeyboardEvent): void {
  // To the ends of the text, as in any field: the library would jump to the smallest and the largest number allowed.
  if (event.key === 'Home' || event.key === 'End') event.stopPropagation()
  if (KEYS.includes(event.key)) read(event)
}
</script>

<template>
  <div
    @beforeinput.capture.stop
    @blur.capture="read"
    @keydown.capture="onKey"
    @pointerdown.capture="read"
    @wheel.capture="read"
    @input="() => { refused = undefined }"
  >
    <UInputNumber
      :model-value="value"
      :locale="locale"
      :min="min"
      :max="max"
      :step="step"
      :step-snapping="integer"
      :format-options="FORMAT"
      :disabled="disabled"
      class="w-full"
      @update:model-value="(next: number | null | undefined) => emit('update', next ?? undefined)"
    />
    <p
      v-if="refused"
      role="alert"
      class="mt-1 text-xs text-error"
    >
      {{ refused }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  refused:
    number: "Το «{typed}» δεν είναι αριθμός. Γράψτε, για παράδειγμα, 1,5."
    whole: "Το «{typed}» δεν χωράει εδώ: γράψτε ακέραιο αριθμό."
    unclear: "Το «{typed}» μπορεί να είναι {large} ή {small}. Γράψτε {large} για το πρώτο ή {clear} για το δεύτερο."
    wholeUnclear: "Το «{typed}» μπορεί να είναι {large} ή {small}. Γράψτε το χωρίς διαχωριστικό χιλιάδων."
en:
  refused:
    number: "“{typed}” is not a number. Write, for example, 1.5."
    whole: "“{typed}” does not fit here: write a whole number."
    unclear: "“{typed}” can be {large} or {small}. Write {large} for the first, or {clear} for the second."
    wholeUnclear: "“{typed}” can be {large} or {small}. Write it without a mark for thousands."
</i18n>
