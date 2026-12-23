<script lang="ts" setup>
/**
 * What Regulation (EU) 2023/988 art. 19 asks an offer made at a distance to
 * show: who makes the product, who answers for it in the Union, and its
 * warnings. All of it is on the page as it loads: the law says clearly and
 * visibly, so none of it sits in a tab or an accordion.
 *
 * One component for every design, painted with tokens; where it sits is each
 * product page's own. The page mounts it only when Django answered something
 * to show (`productSafety` is null otherwise).
 */
const props = defineProps<{
  safety: ProductSafety
  /** The product's `embeddedVideos`: a warning may hold a video. */
  embeddedVideos: readonly EmbeddedVideo[]
}>()

const { t, locale } = useStoreI18n('components/Product/Safety')
const { transformImages, sanitizeArticle } = useHtmlContent()
const tenantStore = useTenantStore()
const headingId = useId()

const contacts = computed(() => [
  { label: t('manufacturer'), contact: props.safety.manufacturer },
  { label: t('responsible_person'), contact: props.safety.responsiblePerson },
].filter((entry): entry is { label: string, contact: SafetyContact } => entry.contact !== null))

// The warnings in the page's language, else in the store's own: a warning
// in another language is better than none, and `lang` tells a screen reader.
const warnings = computed(() => {
  const found = resolveTranslated(props.safety, 'safetyInformation', locale.value, [tenantStore.defaultLocale])
  return found && {
    html: sanitizeArticle(transformImages(found.value), props.embeddedVideos),
    lang: found.locale === locale.value ? undefined : found.locale,
  }
})
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="@container text-sm"
  >
    <h2
      :id="headingId"
      class="text-base font-bold text-highlighted"
    >
      {{ t('title') }}
    </h2>

    <div
      v-if="contacts.length > 0"
      class="
        mt-4 grid gap-5
        @xl:grid-cols-2
      "
    >
      <div
        v-for="{ label, contact } in contacts"
        :key="label"
        class="min-w-0"
      >
        <h3 class="font-semibold text-muted">
          {{ label }}
        </h3>
        <address
          class="
            mt-1 flex flex-col items-start wrap-break-word text-default
            not-italic
          "
        >
          <span v-if="contact.name">{{ contact.name }}</span>
          <span
            v-if="contact.postalAddress"
            class="whitespace-pre-line"
          >{{ contact.postalAddress }}</span>
          <a
            v-if="contact.email"
            :href="`mailto:${contact.email}`"
            class="max-w-full py-0.5 wrap-anywhere underline underline-offset-2"
          >{{ contact.email }}</a>
          <NuxtLink
            v-if="contact.website"
            :to="contact.website"
            external
            target="_blank"
            rel="noopener noreferrer"
            class="max-w-full py-0.5 wrap-anywhere underline underline-offset-2"
          >
            {{ contact.website }}
            <span class="sr-only">({{ t('new_tab') }})</span>
          </NuxtLink>
        </address>
      </div>
    </div>

    <div
      v-if="warnings"
      class="mt-5"
    >
      <h3 class="font-semibold text-muted">
        {{ t('warnings') }}
      </h3>
      <div
        class="article mt-1 max-w-none min-w-0"
        :lang="warnings.lang"
        v-html="warnings.html"
      />
    </div>
  </section>
</template>

<i18n lang="yaml">
el:
  title: Ασφάλεια προϊόντος
  manufacturer: Κατασκευαστής
  responsible_person: Υπεύθυνος στην Ευρωπαϊκή Ένωση
  warnings: Προειδοποιήσεις και οδηγίες ασφαλείας
  new_tab: ανοίγει σε νέα καρτέλα
en:
  title: Product safety
  manufacturer: Manufacturer
  responsible_person: Responsible person in the EU
  warnings: Warnings and safety information
  new_tab: opens in a new tab
</i18n>
