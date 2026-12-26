<script lang="ts" setup>
/** Something that moves by itself, with a button that stops it and starts it again (WCAG 2.2.2). A visitor who asked for less motion sees nothing move, so there is nothing to stop. */
const paused = defineModel<boolean>('paused', { required: true })

const { t } = useI18n({ useScope: 'global' })

/** The row of a moving row, for something in it; none for what a carousel holds, which follows the focus itself. */
const rowOf = (node: EventTarget | null) => (node as Element).closest('[data-slot="content"]')?.closest<HTMLElement>('.overflow-hidden')
/** What the keyboard reaches in a moving row is brought into sight, and the row goes back once it leaves. */
function show({ target }: FocusEvent): void {
  if (rowOf(target) && (target as Element).matches(':focus-visible')) (target as Element).scrollIntoView({ block: 'nearest', inline: 'center' })
}
function goBack({ target, relatedTarget }: FocusEvent): void {
  const row = rowOf(target)
  if (row && !row.contains(relatedTarget as Node | null)) row.scrollTo({ left: 0, top: 0 })
}
</script>

<template>
  <div
    class="group/moving flex w-full flex-col gap-2"
    :data-paused="paused || undefined"
    @focusin="show"
    @focusout="goBack"
  >
    <slot />
    <UButton
      :icon="paused ? 'i-lucide-play' : 'i-lucide-pause'"
      :label="paused ? t('elements.resume') : t('elements.pause')"
      color="neutral"
      variant="ghost"
      size="sm"
      class="
        self-end
        motion-reduce:hidden
      "
      @click="() => { paused = !paused }"
    />
  </div>
</template>
