<script lang="ts" setup>
/**
 * Above the text of a post in a series: which part it is and of what, with
 * links to the parts before and after it. One component for every design: it
 * takes the colours around it, and its classes from the page that draws it.
 */
defineProps<{
  series: BlogSeriesPlace
}>()

const { t } = useStoreI18n('components/Blog/SeriesPlace')

const LINK = `
  inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4
  hover:no-underline
  focus-visible:outline-2 focus-visible:outline-offset-2
  focus-visible:outline-current
`
</script>

<template>
  <nav
    :aria-label="t('label', { series: series.name })"
    class="relative text-sm"
  >
    <p class="font-semibold wrap-anywhere">
      {{ t('part', { position: series.position, total: series.total, series: series.name }) }}
    </p>
    <ul class="flex flex-wrap gap-x-5">
      <li v-if="series.previous">
        <NuxtLink
          :to="series.previous.to"
          :class="LINK"
        >
          <UIcon
            name="i-lucide-arrow-left"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
          <span>{{ t('previous') }}<span class="sr-only">: {{ series.previous.title }}</span></span>
        </NuxtLink>
      </li>
      <li v-if="series.next">
        <NuxtLink
          :to="series.next.to"
          :class="LINK"
        >
          <span>{{ t('next') }}<span class="sr-only">: {{ series.next.title }}</span></span>
          <UIcon
            name="i-lucide-arrow-right"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<i18n lang="yaml">
el:
  label: 'Σειρά άρθρων: {series}'
  part: Μέρος {position} από {total} · {series}
  previous: Προηγούμενο μέρος
  next: Επόμενο μέρος
en:
  label: 'Series of posts: {series}'
  part: Part {position} of {total} · {series}
  previous: Previous part
  next: Next part
</i18n>
