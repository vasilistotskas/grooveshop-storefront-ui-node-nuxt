<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/Feedback')

useSeoMeta({
  title: t('title'),
})

useHead({
  title: t('title'),
})

// The feedback page's anchor (`usePageAnchor`): its heading and the form.
const { sections } = usePageAnchor()
</script>

<template>
  <UContainer class="pt-6 pb-16">
    <!-- The narrow measure belongs to the form, not the page frame. -->
    <div class="flex w-full max-w-3xl flex-col gap-6">
      <header
        v-if="!sectionsProvideHeading(sections)"
        class="flex flex-col gap-2"
      >
        <h1
          class="
            font-display text-[1.875rem]/[1.1] font-bold tracking-[-0.02em]
            text-highlighted
            lg:text-[2.25rem]/[1.1]
          "
        >
          {{ t('heading') }}
        </h1>
        <p class="text-toned">
          {{ t('lead') }}
        </p>
      </header>

      <FeedbackForm />
    </div>
  </UContainer>
</template>

<i18n lang="yaml">
el:
  title: Σχόλια & Παρατηρήσεις
  heading: Πώς τα πήγαμε;
  lead: Πέντε σύντομες ερωτήσεις.
en:
  title: Feedback & Comments
  heading: How did we do?
  lead: Five short questions.
</i18n>
