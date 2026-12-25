<script lang="ts" setup>
/**
 * What somebody wrote under a product, the customer or the store: a longer
 * text is cut to a few lines with a "Read more", and one written in another
 * language than the page's is marked with its own.
 */
const props = defineProps<{
  text: string
  /** The language it is written in. */
  language: string
  /** Shows the line breaks it was typed with. */
  keepLines?: boolean
}>()

const { t, locale } = useStoreI18n('components/Product/Reviews/Text')

/** A text longer than this, or of more lines, is cut to that many lines (`line-clamp-4`). */
const PREVIEW_CHARS = 280
const PREVIEW_LINES = 4

const expanded = ref(false)
const collapsible = computed(() =>
  props.text.length > PREVIEW_CHARS || (props.keepLines && props.text.split('\n').length > PREVIEW_LINES))
const textId = useId()
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <!-- `wrap-anywhere` breaks only a token wider than the card (a
         URL); `break-all` split every Greek word at the edge. -->
    <p
      :id="textId"
      class="wrap-anywhere text-toned"
      :class="{ 'line-clamp-4': collapsible && !expanded, 'whitespace-pre-line': keepLines }"
      :lang="language === locale ? undefined : language"
    >
      {{ text }}
    </p>
    <UButton
      v-if="collapsible"
      :label="expanded ? t('less') : t('more')"
      :aria-expanded="expanded"
      :aria-controls="textId"
      color="neutral"
      variant="link"
      size="sm"
      class="min-h-11 self-start px-0"
      @click="() => { expanded = !expanded }"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  more: Διάβασε περισσότερα
  less: Διάβασε λιγότερα
en:
  more: Read more
  less: Read less
</i18n>
