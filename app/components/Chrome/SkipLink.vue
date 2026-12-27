<script lang="ts" setup>
/**
 * What the keyboard meets first on a page, in every layout and on the error
 * page: the link past the header to the content (`#main-content`), then the
 * button of the accessibility toolbar, in a design that has one
 * (`optionalChrome` in app/utils/variantRegistry.ts), so who needs it does not
 * have to pass the whole page. The toolbar brings its stylesheet and its
 * script before the first paint with it: a layout without this has neither.
 */
const { t } = useI18n()
const tenantStore = useTenantStore()
const accessibilityToolbar = computed(() =>
  resolveOptionalChrome('accessibility_toolbar', tenantStore.schemaName),
)
</script>

<template>
  <a
    href="#main-content"
    class="
      sr-only z-50 rounded-md bg-secondary px-4 py-2 text-sm font-medium
      text-(--ui-on-secondary)
      focus:not-sr-only focus:fixed focus:top-2 focus:left-2
    "
  >
    {{ t('a11y.skip_to_content') }}
  </a>
  <component
    :is="accessibilityToolbar"
    v-if="accessibilityToolbar"
  />
</template>
