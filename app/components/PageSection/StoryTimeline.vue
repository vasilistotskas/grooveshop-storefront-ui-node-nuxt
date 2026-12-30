<script lang="ts" setup>
import type { TimelineItem } from '@nuxt/ui'

/**
 * How the store got here, or how an order gets to the customer.
 *
 * Every step renders as reached: this is a story or a process, not a
 * progress tracker with a current position.
 *
 * `look: 'magazine'` draws the same parts as `PageSection/StoryTimelineMagazine`.
 */
const props = defineProps<{
  heading?: string
  subheading?: string
  items?: Array<{
    title: string
    date?: string
    text?: string
    icon?: string
    nodeId?: string
  }>
  surface?: 'default' | 'muted' | 'ink'
  look?: 'magazine'
}>()

const mark = useBuilderMark()

const timelineItems = computed<TimelineItem[]>(() =>
  (props.items ?? []).map((item, index) => ({
    value: index,
    title: item.title,
    date: item.date,
    description: item.text,
    icon: item.icon ?? 'i-heroicons-sparkles',
  })),
)

const lastValue = computed(() => timelineItems.value.length - 1)
</script>

<template>
  <PageSectionStoryTimelineMagazine
    v-if="look === 'magazine' && items?.length"
    :heading="heading"
    :subheading="subheading"
    :items="items"
    :surface="surface"
  />
  <PageSectionBand
    v-else-if="timelineItems.length"
    :heading="heading"
    :subheading="subheading"
    :surface="surface"
    :texts="BAND_TEXTS"
  >
    <!-- Flush-left with the heading above it: centred, the steps
         started ~240px right of their own h2 and read as an unrelated
         block. The max width keeps the measure comfortable. -->
    <UTimeline
      v-bind="mark.items(items ?? [])"
      :items="timelineItems"
      :default-value="lastValue"
      color="secondary"
      size="lg"
      class="w-full max-w-2xl"
      :ui="{
        title: 'font-display text-base font-semibold text-highlighted',
        description: 'text-sm text-muted',
        date: 'text-accent',
      }"
    >
      <template
        v-if="mark.onCanvas"
        #date="{ item }"
      >
        <span
          v-if="item.date"
          :data-builder-text="mark.text('/date')"
        >{{ item.date }}</span>
      </template>
      <template
        v-if="mark.onCanvas"
        #title="{ item }"
      >
        <span
          v-if="item.title"
          :data-builder-text="mark.text('/title')"
        >{{ item.title }}</span>
      </template>
      <template
        v-if="mark.onCanvas"
        #description="{ item }"
      >
        <span
          v-if="item.description"
          :data-builder-text="mark.text('/text')"
        >{{ item.description }}</span>
      </template>
    </UTimeline>
  </PageSectionBand>
</template>
