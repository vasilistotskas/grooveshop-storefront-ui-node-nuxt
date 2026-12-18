<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const region = defineModel<string>()
defineProps<{
  items: Array<{ label: string | undefined, value: string, disabled?: boolean }>
  disabled?: boolean
}>()
</script>

<template>
  <USelectMenu
    v-model="region"
    v-bind="$attrs"
    :items="items"
    :disabled="disabled"
    value-key="value"
    name=""
  />
  <!-- SelectMenu's search input cannot receive address autofill. Keep one
       named native control bound to the same alpha for the browser. -->
  <RegionPickerAutofill
    v-model="region"
    :items="items"
    :disabled="disabled"
  />
</template>
