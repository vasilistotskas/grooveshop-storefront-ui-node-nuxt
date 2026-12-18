<script setup lang="ts">
defineProps<{
  src: string
  alt: string
}>()

const { t } = useStoreI18n('components/Article/ImageViewer')
</script>

<template>
  <UModal
    fullscreen
    :title="alt || t('image')"
    :ui="{ content: 'bg-neutral-950' }"
  >
    <template #content="{ close }">
      <div
        class="flex min-h-0 flex-1 cursor-zoom-out items-center justify-center"
        @click="close"
      >
        <img
          :src="src"
          :alt="alt"
          class="max-h-full max-w-full object-contain"
        >
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="solid"
          square
          :aria-label="t('close')"
          class="absolute inset-e-4 top-4"
          @click.stop="close"
        />
      </div>
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  image: Εικόνα άρθρου
  close: Κλείσιμο
en:
  image: Article image
  close: Close
</i18n>
