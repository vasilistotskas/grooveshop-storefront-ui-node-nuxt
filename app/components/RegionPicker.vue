<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const region = defineModel<string>()
defineProps<{
  /** What the field asks for: a region, a prefecture. */
  label: string
  items: Array<{ label: string | undefined, value: string, disabled?: boolean }>
  disabled?: boolean
  /**
   * Asks for the regions again; set only while they could not be read. The
   * picker then says so and offers it, or a required region would leave the
   * form with no way on.
   */
  retry?: () => Promise<void>
}>()

const { t } = useStoreI18n('components/RegionPicker')
</script>

<template>
  <FormPicker
    v-model="region"
    v-bind="$attrs"
    :label="label"
    :items="items"
    :disabled="disabled || !!retry"
    name=""
  />
  <!-- SelectMenu's search input cannot receive address autofill. Keep one
       named native control bound to the same alpha for the browser. -->
  <RegionPickerAutofill
    v-model="region"
    :items="items"
    :disabled="disabled || !!retry"
  />
  <div
    v-if="retry"
    role="alert"
    class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
  >
    <span class="text-error">{{ t('failed') }}</span>
    <UButton
      :label="t('retry')"
      icon="i-lucide-refresh-cw"
      color="neutral"
      variant="outline"
      size="sm"
      loading-auto
      @click="retry"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  failed: Η λίστα δεν φορτώθηκε.
  retry: Δοκίμασε ξανά
en:
  failed: The list could not be loaded.
  retry: Try again
</i18n>
