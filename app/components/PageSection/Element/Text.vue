<script lang="ts" setup>
/** The `text` element: prose among other elements, on the terms of the `rich_text` section (`PageSection/RichText` says why it is sanitised here too). */
const props = defineProps<{ part: UiPart | undefined }>()

const { sanitizeArticle } = useHtmlContent()
const sectionVideos = useSectionVideos()
const mark = useBuilderMark()

const html = computed(() => sanitizeArticle(props.part?.content as string | undefined, sectionVideos()))
</script>

<template>
  <div
    v-if="html"
    v-bind="mark(part)"
    :class="['article w-full max-w-none', styleClasses(part?.style)?.root]"
    v-html="html"
  />
</template>
