<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Form/PasswordInput')

// Not `defineModel`: a form may start without a password, and this only ever writes text.
defineProps<{
  modelValue?: string
  toggleAriaLabel?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const showPassword = ref(false)
</script>

<template>
  <UInput
    :model-value="modelValue"
    :type="showPassword ? 'text' : 'password'"
    v-bind="$attrs"
    :ui="{
      root: 'w-full',
      trailing: 'pe-1',
    }"
    @update:model-value="(value) => emit('update:modelValue', value)"
  >
    <template #trailing>
      <UButton
        color="neutral"
        variant="link"
        size="sm"
        :icon="showPassword ? 'i-heroicons-eye-slash' : 'i-heroicons-eye'"
        :aria-label="toggleAriaLabel || (showPassword ? t('password.hide') : t('password.show'))"
        :aria-pressed="showPassword"
        @click="() => { showPassword = !showPassword }"
      />
    </template>
  </UInput>
</template>

<i18n lang="yaml">
el:
  password:
    show: Δείξε τον κωδικό
    hide: Κρύψε τον κωδικό
en:
  password:
    show: Show the password
    hide: Hide the password
</i18n>
