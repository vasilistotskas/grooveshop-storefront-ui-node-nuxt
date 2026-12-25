<script lang="ts" setup>
/**
 * The store's answer to a review, under the customer's own words wherever the
 * review shows: signed with the store's name, dated, and said to be edited
 * when its text changed. Django serves one only while the review is approved.
 *
 * It is a named group, so a screen reader does not read it as part of the
 * review, and plain text whose line breaks are the store's.
 */
defineProps<{
  answer: ReviewAnswer
}>()

const { t, locale } = useStoreI18n('components/Product/Reviews/Answer')
const headingId = useId()
</script>

<template>
  <div
    role="group"
    :aria-labelledby="headingId"
    class="flex flex-col gap-1.5 border-s-2 border-accented ps-4 text-sm"
  >
    <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-toned">
      <strong
        :id="headingId"
        class="wrap-anywhere text-highlighted"
      >{{ t('from', { store: answer.storeName }) }}</strong>
      <NuxtTime
        :datetime="answer.createdAt"
        :locale="locale"
        day="numeric"
        month="short"
        year="numeric"
        class="text-[0.8125rem]"
      />
      <span
        v-if="answer.editedAt"
        class="text-[0.8125rem]"
      >{{ t('edited') }}</span>
    </div>
    <ProductReviewsText
      :text="answer.text"
      :language="answer.language"
      class="whitespace-pre-line"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  from: Απάντηση από {store}
  edited: (τροποποιήθηκε)
en:
  from: Answer from {store}
  edited: (edited)
</i18n>
