<script lang="ts" setup>
/**
 * The number field of the editor. The library takes the sign of the thousands
 * out of what is typed, so in Greek "1.5" would be 15 without a word: what is
 * written is read here first (`writtenNumber`), and what cannot be taken is
 * refused with the reason, the number before it kept.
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

/** As many decimals as a merchant types; the library's own default would round them to three. */
const FORMAT: Intl.NumberFormatOptions = { maximumFractionDigits: 10 }
const written = (value: number | undefined) => value === undefined ? '' : new Intl.NumberFormat(locale.value, FORMAT).format(value)

const refused = ref<string>()

/**
 * Puts what is typed as the library reads it, before the library reads it: at
 * the end of the typing, and before a key, a button or the wheel counts on from it.
 */
function read({ target, currentTarget }: Event): void {
  const input = (currentTarget as HTMLElement).querySelector('input')!
  const typed = input.value.trim()
  if (typed === '' || typed === written(props.value) || (target !== input && !(target as Element).closest('button'))) return
  const value = writtenNumber(typed, locale.value)
  const taken = value !== undefined && (!props.integer || Number.isInteger(value))
  refused.value = taken ? undefined : t(props.integer ? 'refused.whole' : 'refused.number', { typed })
  input.value = written(taken ? value : props.value)
}
const KEYS = ['Enter', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown']
function onKey(event: KeyboardEvent): void {
  if (KEYS.includes(event.key)) read(event)
}
</script>

<template>
  <div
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
en:
  refused:
    number: "“{typed}” is not a number. Write, for example, 1.5."
    whole: "“{typed}” does not fit here: write a whole number."
</i18n>
