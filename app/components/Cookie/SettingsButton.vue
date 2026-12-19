<script lang="ts" setup>
/**
 * The way back into the cookie choices from a page that has no site footer
 * (the checkout, the sign-in pages): the banner promises the choice can be
 * changed or withdrawn from the bottom of every page, and withdrawing must
 * be as easy as giving it. The site footers draw the same entry in their own
 * line; these pages draw this one.
 *
 * A store with no optional service has no choice to change, so it draws
 * nothing, like the banner. Client-only like the footer's: the decision
 * lives in the visitor's cookie, and the cached routes are rendered once for
 * everyone. The caller styles it (`class` lands on the button).
 */
defineOptions({ inheritAttrs: false })

const { t } = useStoreI18n('components/Cookie/SettingsButton')
const tenantStore = useTenantStore()
const { isModalActive } = useCookieControl()
</script>

<template>
  <ClientOnly v-if="tenantStore.hasOptionalServices">
    <button
      v-bind="$attrs"
      type="button"
      @click="() => { isModalActive = true }"
    >
      {{ t('label') }}
    </button>
  </ClientOnly>
</template>

<i18n lang="yaml">
el:
  label: Ρυθμίσεις cookies
en:
  label: Cookie settings
</i18n>
