<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Feedback')

useSeoMeta({
  title: t('title'),
})

useHead({
  title: t('title'),
})

// Optional per-tenant branded band above the form — sections from a
// published 'feedback' builder page. Fallback is EMPTY, so tenants without
// a layout render exactly as before.
const { sections: brandSections } = await useBuilderPage('feedback')
</script>

<template>
  <WebsidePageWrapper class="flex flex-col">
    <!-- Breadcrumb ABOVE the branded band (crumb landed mid-page for
         tenants with published sections). -->
    <WebsidePageBreadcrumb />
    <div
      v-if="brandSections.length"
      class="
        mb-8 grid gap-6
        md:gap-10
      "
    >
      <PageSectionRenderer
        v-for="(section, position) in brandSections"
        :key="section.id"
        :section="section"
        :position="position"
      />
    </div>
    <!-- Narrow measure belongs to the FORM, not the page frame (see
         contact.vue) — on PageWrapper it also squeezed the breadcrumb
         and the branded band. -->
    <div class="mx-auto w-full max-w-4xl">
      <WebsidePageTitle
        v-if="!sectionsProvideHeading(brandSections)"
        :text="t('title')"
        class="mb-4 text-center capitalize"
      />

      <WebsideFeedbackForm />
    </div>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Σχόλια & Παρατηρήσεις
en:
  title: Feedback & Comments
</i18n>
