<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Feedback')

// The feedback page's anchor (`usePageAnchor`): its heading and the form.
// Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
const { position, heading } = usePageAnchor()

useSeoMeta({
  title: t('title'),
})

useHead({
  title: t('title'),
})
</script>

<template>
  <!-- First on its page, it stands right under the breadcrumb: the shell's space above its sections is not this page's. -->
  <div
    class="mx-auto w-full max-w-4xl"
    :class="position === 0 && '-mt-4'"
  >
    <WebsidePageTitle
      v-if="heading"
      :level="heading"
      :text="t('title')"
      class="mb-4 text-center capitalize"
    />

    <WebsideFeedbackForm />
  </div>
</template>

<i18n lang="yaml">
el:
  title: Σχόλια & Παρατηρήσεις
en:
  title: Feedback & Comments
</i18n>
