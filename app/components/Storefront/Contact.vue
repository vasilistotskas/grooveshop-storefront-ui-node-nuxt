<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/Contact')

// The contact page's anchor (`usePageAnchor`): the form and the ways to reach the store.
// Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
const { sections, position, heading } = usePageAnchor()

const tenantStore = useTenantStore()
useSeoMeta({
  title: t('title'),
  description: () => t('description', { storeName: tenantStore.storeName }),
})
useHead({
  title: t('title'),
})

/**
 * A BAND like every section beside it, so it paints the surface opposite the
 * one it follows rather than floating in the page's gutter. First, or alone,
 * it takes the ground.
 */
const surface = computed<'default' | 'muted'>(() =>
  position.value % 2 === 0 ? 'default' : 'muted',
)

// A layout that already carries the opening hours would show them twice.
const layoutHasHours = computed(() => sectionsProvideHours(sections.value))
</script>

<template>
  <PageSectionBand
    :surface="surface"
    padding="sm"
  >
    <header
      v-if="heading"
      class="mb-8 flex flex-col gap-2"
    >
      <component
        :is="heading"
        class="
          font-display text-[1.875rem]/[1.1] font-bold tracking-[-0.02em]
          text-highlighted
          lg:text-[2.25rem]/[1.1]
        "
      >
        {{ t('heading') }}
      </component>
      <p class="max-w-2xl text-toned">
        {{ t('lead') }}
      </p>
    </header>

    <div
      class="
        grid grid-cols-[minmax(0,1fr)] gap-6
        lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start
      "
    >
      <ContactForm />

      <div class="flex flex-col gap-6">
        <ContactMethodsCard />
        <ContactHoursCard v-if="!layoutHasHours" />
      </div>
    </div>
  </PageSectionBand>
</template>

<i18n lang="yaml">
el:
  title: Επικοινωνήστε μαζί μας
  description: Στείλτε το μήνυμά σας στο κατάστημα {storeName} από τη φόρμα επικοινωνίας και θα σας απαντήσουμε με email.
  heading: Μίλα με έναν άνθρωπο
  lead: Πες μας τι χρειάζεσαι και θα σου απαντήσουμε με email.
en:
  title: Contact us
  description: Send {storeName} a message with the contact form and we will reply by email.
  heading: Talk to a human
  lead: Tell us what you need and we will reply by email.
</i18n>
