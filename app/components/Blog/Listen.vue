<script setup lang="ts">
/**
 * "Listen to the article": play, pause and stop for the device's own speech
 * (`useArticleSpeech`). Drawn by every design's post page, and only for a
 * store with the `blogListen` preference. The row keeps its height while the
 * device's voices are not known yet, so the text below does not move.
 */
const props = defineProps<{
  title: HTMLElement | null
  body: HTMLElement | null
  /** The language the article is written in. */
  language: string
}>()

const { t } = useStoreI18n('components/Blog/Listen')

const { voice, state, play, pause, stop } = useArticleSpeech({
  parts: () => [props.title, props.body],
  language: () => props.language,
})

const main = useTemplateRef('main')

const action = computed(() => ({
  idle: { label: t('listen'), icon: 'i-lucide-volume-2', run: play },
  playing: { label: t('pause'), icon: 'i-lucide-pause', run: pause },
  paused: { label: t('resume'), icon: 'i-lucide-play', run: play },
})[state.value])

// The stop button leaves with what it stops: the focus stays in the row.
async function end() {
  stop()
  await nextTick()
  main.value?.$el.focus()
}
</script>

<template>
  <div
    class="flex min-h-11 flex-wrap items-center gap-2"
    role="group"
    :aria-label="t('group')"
  >
    <template v-if="voice">
      <UButton
        ref="main"
        :label="action.label"
        :icon="action.icon"
        color="neutral"
        variant="outline"
        class="min-h-11"
        @click="() => { action.run() }"
      />
      <UButton
        v-if="state !== 'idle'"
        :label="t('stop')"
        icon="i-lucide-square"
        color="neutral"
        variant="ghost"
        class="min-h-11"
        @click="end"
      />
    </template>
  </div>
</template>

<i18n lang="yaml">
el:
  group: Ανάγνωση του άρθρου με φωνή
  listen: Άκου το άρθρο
  pause: Παύση
  resume: Συνέχεια
  stop: Διακοπή
en:
  group: Read the article aloud
  listen: Listen to the article
  pause: Pause
  resume: Resume
  stop: Stop
</i18n>
