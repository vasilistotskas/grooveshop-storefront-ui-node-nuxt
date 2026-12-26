<script lang="ts" setup generic="T extends string">
/**
 * A `USelectMenu` for one value of a short list, named by its field and by
 * what it shows. It is a button, and a label is the whole name of a button:
 * "Region" alone never says which one is picked (WCAG 2.5.3, 4.1.2).
 *
 * Everything else (icon, size) goes to the menu itself.
 */
defineOptions({ inheritAttrs: false })

const picked = defineModel<T>()
const props = defineProps<{
  /** What the field asks for. */
  label: string
  items: Array<{ label: string | undefined, value: T, disabled?: boolean }>
  placeholder?: string
  /** Offers a button that empties it. */
  clear?: boolean
}>()

/** The menu's own view of them: a generic value is more than its types can follow. */
const options = computed<Array<{ label: string | undefined, value: string, disabled?: boolean }>>(() => props.items)

const name = computed(() => {
  const shown = props.items.find(item => item.value === picked.value)?.label ?? props.placeholder
  return shown ? `${props.label}: ${shown}` : props.label
})

/** The menu writes `null` when it is emptied: no item has it, and the model is then `undefined`. */
function pick(value: string | null | undefined) {
  picked.value = props.items.find(item => item.value === value)?.value
}
</script>

<template>
  <USelectMenu
    :model-value="picked"
    v-bind="$attrs"
    :items="options"
    :placeholder="placeholder"
    :clear="clear"
    :aria-label="name"
    value-key="value"
    @update:model-value="pick"
  />
</template>
