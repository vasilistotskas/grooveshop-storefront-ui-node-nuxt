<script lang="ts" setup>
/**
 * The page of the account the customer is on, inside the account's frame
 * (`Chrome/AccountShell`, each design's), and below it the store's sections.
 * The page is drawn as it is and knows nothing of them: the overview has a
 * template of its own (`account`), every other page the one they share
 * (`account-page`), whose sections stay as the customer goes from one to the
 * next.
 */
defineSlots<{ default: (props: object) => unknown }>()

const { $routeBaseName } = useNuxtApp()
const route = useRoute()
const onOverview = computed(() => $routeBaseName(route) === 'account')
/** The page stands for the anchor, which the editor's canvas marks. */
const below = useTemplateRef<{ anchor: BuilderSection }>('below')
</script>

<template>
  <PageSectionAnchorMark :section="below?.anchor">
    <slot />
  </PageSectionAnchorMark>
  <StorefrontAccountSections
    v-if="onOverview"
    ref="below"
    page-type="account"
  />
  <StorefrontAccountSections
    v-else
    ref="below"
    page-type="account-page"
  />
</template>
