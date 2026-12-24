<script lang="ts" setup>
/**
 * Right after the text of a post in a series: a card that leads to the next
 * part. The last part has none, so its page draws no card. One component for
 * every design: it takes the colours around it, and its ground and corners
 * from the page that draws it.
 */
defineProps<{
  series: BlogSeriesPlace
  next: BlogSeriesPart
}>()

const { t } = useStoreI18n('components/Blog/SeriesNext')
</script>

<template>
  <nav :aria-label="t('label', { series: series.name })">
    <NuxtLink
      :to="next.to"
      class="
        group flex items-center justify-between gap-4 rounded-[inherit] p-5
        focus-visible:outline-2 focus-visible:outline-offset-2
        focus-visible:outline-current
      "
    >
      <span class="flex min-w-0 flex-col gap-1">
        <span class="text-sm">{{ t('part', { position: series.position + 1, total: series.total }) }}</span>
        {{ ' ' }}<span
          class="
            font-display text-lg/snug font-bold wrap-anywhere
            group-hover:underline
          "
        >{{ next.title }}</span>
      </span>
      <UIcon
        name="i-lucide-arrow-right"
        class="size-5 shrink-0"
        aria-hidden="true"
      />
    </NuxtLink>
  </nav>
</template>

<i18n lang="yaml">
el:
  label: 'Συνέχεια της σειράς: {series}'
  part: Επόμενο · Μέρος {position} από {total}
en:
  label: 'Continue the series: {series}'
  part: Next · Part {position} of {total}
</i18n>
