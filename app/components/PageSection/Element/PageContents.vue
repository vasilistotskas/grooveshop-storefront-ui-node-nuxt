<script lang="ts" setup>
/** The `page_contents` element: a link to each section of the page that has a heading (`usePageContents`). */
const props = defineProps<{ part: UiPart | undefined }>()

const { t } = useI18n({ useScope: 'global' })
const mark = useBuilderMark()
const entries = usePageContents()
const title = computed(() => (props.part?.title as string | undefined) || t('elements.page_contents'))
</script>

<template>
  <nav
    v-if="part && entries.length > 1"
    v-bind="mark(part)"
    :aria-label="title"
    class="w-full text-start"
  >
    <p
      :aria-hidden="mark.onCanvas ? undefined : 'true'"
      :data-builder-text="mark.text('/title')"
      class="mb-2 text-sm font-semibold text-highlighted"
    >
      {{ title }}
    </p>
    <ul class="flex flex-col gap-1 border-s border-default">
      <li
        v-for="entry in entries"
        :key="entry.id"
      >
        <a
          :href="`#${entry.id}`"
          class="
            -ms-px block border-s border-transparent py-1 ps-3 text-sm
            wrap-anywhere text-toned
            hover:border-accented hover:text-highlighted
            focus-visible:outline-2 focus-visible:outline-primary
          "
        >{{ entry.label }}</a>
      </li>
    </ul>
  </nav>
</template>
