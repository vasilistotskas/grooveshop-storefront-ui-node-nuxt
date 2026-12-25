<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/Contact')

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

// The side cards (phone, email, offices, opening hours) are the merchant's
// own data. With none to show the form keeps the page to itself, centred;
// with any it shares the row from `lg` up. A layout that already carries the
// opening hours would show them twice.
const { hasAny: hasMethods } = useContactMethods()
const { hasData: hasHours } = useBusinessHours()
const layoutHasHours = computed(() => sectionsProvideHours(sections.value))
const showHours = computed(() => hasHours.value && !layoutHasHours.value)
const hasSide = computed(() => hasMethods.value || showHours.value)
</script>

<template>
  <!-- The FORM is what wants a narrow measure — not the page. The
       constraint used to sit on PageWrapper, which also squeezed
       the breadcrumb and the branded band to 2xl and left this
       page visibly narrower than every other one. -->
  <div
    class="mx-auto w-full"
    :class="[hasSide ? 'max-w-5xl' : 'max-w-2xl', position === 0 && `
      pt-4
      md:pt-8
    `]"
  >
    <WebsidePageTitle
      v-if="heading"
      :level="heading"
      :text="t('title')"
      class="mb-4 text-center capitalize"
    />

    <div
      class="grid grid-cols-1 gap-6"
      :class="hasSide && `
        lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start
      `"
    >
      <WebsideContactForm />

      <!-- The form's own frame (`container`, its `sm:px-6`, a card at most
           `max-w-xl`), so below `lg` the cards line up with the form above
           them; from `lg` they fill the column beside it, level with the
           form card (which sits under its `sm:py-6`). -->
      <div
        v-if="hasSide"
        class="
          container mx-auto
          sm:px-6
          lg:px-0 lg:pt-6
        "
      >
        <div
          class="
            mx-auto flex max-w-xl flex-col gap-6
            lg:max-w-none
          "
        >
          <WebsideContactMethodsCard />
          <WebsideContactHoursCard v-if="!layoutHasHours" />
        </div>
      </div>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  title: Επικοινωνήστε μαζί μας
  description: Στείλτε το μήνυμά σας στο κατάστημα {storeName} από τη φόρμα επικοινωνίας και θα σας απαντήσουμε με email.
en:
  title: Contact us
  description: Send {storeName} a message with the contact form and we will reply by email.
</i18n>
