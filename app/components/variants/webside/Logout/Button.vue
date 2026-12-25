<script lang="ts" setup>
import type { ButtonProps } from '#ui/types'

defineProps({
  size: {
    type: String as PropType<ButtonProps['size']>,
    default: 'xl',
  },
})

const { t } = useI18n()
const { signOut } = useSignOut()
</script>

<template>
  <UButton
    :aria-label="t('logout')"
    :color="'error'"
    :label="t('logout')"
    :size="size"
    :title="t('logout')"
    :variant="'subtle'"
    class="
      text-error-700
      dark:text-error-400
    "
    @click="signOut"
  />
</template>
