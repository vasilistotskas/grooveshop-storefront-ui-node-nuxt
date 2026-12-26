<script lang="ts" setup>
/** Something that moves by itself, with a button that stops it and starts it again (WCAG 2.2.2). A visitor who asked for less motion sees nothing move, so there is nothing to stop. */
const paused = defineModel<boolean>('paused', { required: true })

const { t } = useI18n({ useScope: 'global' })
</script>

<template>
  <div class="flex w-full flex-col gap-2">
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
