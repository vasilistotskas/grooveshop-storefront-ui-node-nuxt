<script lang="ts" setup generic="T extends StepperItem">
import type { StepperItem } from '@nuxt/ui'

/**
 * The steps of a flow, wherever one is drawn: `UStepper`, which says to a
 * screen reader which step is open in the page's language, with the step's
 * name. Reka UI writes that line in English in `StepperRoot`, with no way to
 * translate it, so its own is kept from being read. The page builder's steps
 * say it the same way (`useElementItems`).
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  items: T[]
  /** The open one: its place, or its `value`. */
  modelValue?: string | number
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string | number | undefined] }>()
defineSlots<{
  title?: (scope: { item: T }) => unknown
  content?: (scope: { item?: T }) => unknown
}>()

const { t } = useI18n({ useScope: 'global' })
const stepper = useTemplateRef<{ hasNext: boolean, hasPrev: boolean, next: () => void, prev: () => void }>('stepper')

const open = computed(() => typeof props.modelValue === 'string' ? props.items.findIndex(({ value }) => value === props.modelValue) : props.modelValue ?? 0)
const said = computed(() => {
  const item = props.items[open.value]
  return item ? t('elements.step', { step: open.value + 1, total: props.items.length, name: item.title ?? '' }) : ''
})

defineExpose({
  next: () => stepper.value?.next(),
  prev: () => stepper.value?.prev(),
  get hasNext() {
    return stepper.value?.hasNext ?? false
  },
  get hasPrev() {
    return stepper.value?.hasPrev ?? false
  },
})
</script>

<template>
  <UStepper
    ref="stepper"
    v-bind="$attrs"
    :items="items"
    :model-value="modelValue"
    :class="ENGLISH_STEP_HIDDEN"
    @update:model-value="(value) => emit('update:modelValue', value)"
  >
    <template
      v-if="$slots.title"
      #title="{ item }"
    >
      <slot
        name="title"
        :item="item"
      />
    </template>
    <template
      v-if="$slots.content"
      #content="{ item }"
    >
      <slot
        name="content"
        :item="item"
      />
    </template>
  </UStepper>
  <p
    role="status"
    class="sr-only"
  >
    {{ said }}
  </p>
</template>
