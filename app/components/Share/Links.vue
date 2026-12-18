<script setup lang="ts">
import type { ButtonProps } from '#ui/types'

const props = defineProps<{
  title: string
  url: string
  size: ButtonProps['size']
  variant: ButtonProps['variant']
}>()

const { t } = useStoreI18n('components/Share/Links')
const text = computed(() => encodeURIComponent(shareText(props.title, props.url)))

// Messenger's Send dialog requires a Facebook app ID and does not support
// phones. On phones Messenger is available through the native share sheet.
const links = computed(() => [
  { href: `https://wa.me/?text=${text.value}`, icon: 'i-mdi-whatsapp', label: t('whatsapp') },
  { href: `viber://forward?text=${text.value}`, icon: 'i-brand-viber', label: t('viber') },
])
</script>

<template>
  <div class="flex items-center gap-2">
    <UButton
      v-for="link in links"
      :key="link.href"
      :to="link.href"
      external
      target="_blank"
      rel="noopener noreferrer"
      :aria-label="link.label"
      :icon="link.icon"
      square
      color="neutral"
      :variant="variant"
      :size="size"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  whatsapp: Κοινοποίηση στο WhatsApp
  viber: Κοινοποίηση στο Viber
en:
  whatsapp: Share on WhatsApp
  viber: Share on Viber
</i18n>
