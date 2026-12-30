<script lang="ts" setup>
/**
 * The proof row — "2.500+ παραγγελίες", "4.8/5": big figures read
 * left to right, each over its label, ruled off from the next on a
 * desk.
 *
 * `hero_banner` carries the same `stats` shape inline; this is the band
 * for a page whose hero is a photo or a carousel and has nowhere to put
 * them.
 */
const props = defineProps<{
  items?: Array<{ value: string, label: string, nodeId?: string }>
  surface?: 'default' | 'muted'
}>()

const mark = useBuilderMark()

const entries = computed(() => props.items ?? [])
</script>

<template>
  <PageSectionBand
    v-if="entries.length"
    :surface="surface ?? 'muted'"
    padding="sm"
  >
    <dl
      :class="[
        'grid grid-cols-2 gap-6',
        entries.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3',
      ]"
    >
      <!-- The label is the term and the figure its description, in that
           DOM order — a `<dl>` group holds only `dt`/`dd`, and the old
           visible label was a `<p>` beside a hidden copy of itself
           (Lighthouse `definition-list`). `flex-col-reverse` keeps the
           figure on top on screen, and `justify-end` (the TOP, in a
           reversed column) keeps a row's figures level when one label
           wraps to two lines. -->
      <div
        v-for="entry in entries"
        :key="entry.label"
        v-bind="mark(entry)"
        class="
          flex flex-col-reverse justify-end gap-1
          lg:border-s lg:border-default lg:ps-6
        "
      >
        <dt
          :data-builder-text="mark.text('/label')"
          class="font-semibold text-muted"
        >
          {{ entry.label }}
        </dt>
        <dd
          :data-builder-text="mark.text('/value')"
          class="
            font-display text-[2.125rem]/[1.1] font-bold tracking-[-0.02em]
            text-highlighted
            lg:text-[3.25rem]/[1.1]
          "
        >
          {{ entry.value }}
        </dd>
      </div>
    </dl>
  </PageSectionBand>
</template>
