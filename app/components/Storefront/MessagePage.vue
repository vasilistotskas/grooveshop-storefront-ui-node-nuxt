<script lang="ts" setup>
/**
 * The page a mail's or a payment's own address opens (`message`): the body of
 * that address first, as it always was, then the store's sections. The body is
 * drawn by the design as a page of its own (`resolvePage`) and knows nothing of
 * them, so to confirm, or to stop the mail, takes what it always took.
 */
const props = defineProps<{ message: MessagePageKey }>()

const tenantStore = useTenantStore()
const body = computed(() => resolvePage(props.message, tenantStore.schemaName))

const { page, sections } = await useBuilderSections('message')
// The address holds a key: a video stays a link, so no other site is on the page.
const without = computed(() => sections.value.map(section => ({ ...section, embeddedVideos: [] })))
</script>

<template>
  <StorefrontAnchoredPage
    page-type="message"
    :page="page"
    :sections="without"
  >
    <template #default>
      <component :is="body" />
    </template>
  </StorefrontAnchoredPage>
</template>
