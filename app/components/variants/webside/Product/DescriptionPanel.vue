<script lang="ts" setup>
const props = defineProps<{
  html: string | null | undefined
  /** The product's `embeddedVideos`. */
  embeddedVideos: readonly EmbeddedVideo[]
}>()

const { t } = useStoreI18n('components/variants/webside/Product/DescriptionPanel')

const { sanitizeArticle } = useHtmlContent()

// Shares the blog body's sanitiser: product descriptions are the
// same admin-authored TinyMCE HTML and had the same silent
// iframe-stripping bug.
const sanitizedHtml = computed(() => sanitizeArticle(props.html, props.embeddedVideos))

const hasHtml = computed(() => sanitizedHtml.value.trim().length > 0)
</script>

<template>
  <div
    class="
      max-w-none pt-2
      md:py-4
    "
  >
    <!-- The blog body's reading size (`.article-lg`), over the
         accordion body's `text-sm`; the specifications panel beside it
         stays compact. -->
    <div
      v-if="hasHtml"
      class="article article-lg"
      v-html="sanitizedHtml"
    />
    <p
      v-else
      class="
        text-gray-500
        dark:text-gray-200
      "
    >
      {{ t('no_description_available') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  no_description_available: Δεν υπάρχει διαθέσιμη περιγραφή
en:
  no_description_available: No description available
</i18n>
