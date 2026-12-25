<script lang="ts" setup>
/**
 * One review on the product page: its stars, who wrote it and when,
 * what they said, and the store's answer when it gave one.
 *
 * The reviewer is named by first name and initial, never in full: a
 * product page is public and the shopper wrote for the store, not for a
 * search index. The comment shows in the language it was written in
 * when the page's has none, marked with its `lang`.
 */
const props = defineProps<{
  review: ProductReview
}>()

const { t, locale } = useStoreI18n('components/Product/Reviews/Item')
const tenantStore = useTenantStore()

const author = computed(() => reviewerName(props.review.user) ?? t('anonymous'))
const comment = computed(() =>
  resolveTranslated(props.review, 'comment', locale.value, [tenantStore.defaultLocale]),
)
</script>

<template>
  <article class="flex flex-col gap-2.5 border-b border-default py-5.5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <ProductReviewsStars :rate="review.rate" />
        <strong class="text-sm text-highlighted">{{ author }}</strong>
        <UBadge
          v-if="review.isVerifiedPurchase"
          :label="t('verified')"
          icon="i-lucide-check"
          color="success"
          variant="subtle"
          :ui="{ base: 'text-toned', leadingIcon: 'text-success' }"
          size="sm"
        />
      </div>
      <ShopTime
        :datetime="review.publishedAt ?? review.createdAt"
        :locale="locale"
        relative
        numeric="auto"
        class="text-[0.8125rem] text-toned"
      />
    </div>
    <ProductReviewsText
      v-if="comment"
      :text="comment.value"
      :language="comment.locale"
    />
    <ProductReviewsAnswer
      v-if="review.answer"
      :answer="review.answer"
    />
  </article>
</template>

<i18n lang="yaml">
el:
  anonymous: Ανώνυμος πελάτης
  verified: Επαληθευμένη αγορά
en:
  anonymous: Anonymous shopper
  verified: Verified purchase
</i18n>
