<script setup lang="ts">
/**
 * The named native control the browser's address autofill fills
 * (`RegionPicker`: the menu's search input cannot receive it). A change
 * here tells the form the field changed, as the menu does, so an error the
 * field shows is checked again. A component of its own because
 * `useFormField` hides the field from what its caller renders, and the
 * menu beside it needs the field.
 */
const region = defineModel<string>()
defineProps<{
  items: Array<{ label: string | undefined, value: string, disabled?: boolean }>
  disabled?: boolean
}>()

const { emitFormChange } = useFormField()
</script>

<template>
  <select
    v-model="region"
    name="region"
    autocomplete="address-level1"
    class="sr-only"
    tabindex="-1"
    aria-hidden="true"
    :disabled="disabled"
    @change="emitFormChange"
  >
    <option value="" />
    <option v-for="item in items" :key="item.value" :value="item.value" :disabled="item.disabled">
      {{ item.label }}
    </option>
  </select>
</template>
