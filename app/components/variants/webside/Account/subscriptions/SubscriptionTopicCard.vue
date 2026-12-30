<script setup lang="ts">
const { t, locale } = useStoreI18n('components/variants/webside/Account/subscriptions/SubscriptionTopicCard')

const props = defineProps<{
  topic: SubscriptionTopic
  isSubscribed: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  subscribe: []
  unsubscribe: []
}>()

const localLoading = ref(false)
const timeoutId = ref<ReturnType<typeof setTimeout> | null>(null)

const isToggling = computed(() => props.loading || localLoading.value)

const handleToggle = (checked: boolean) => {
  if (isToggling.value) return

  localLoading.value = true

  if (checked) {
    emit('subscribe')
  }
  else {
    emit('unsubscribe')
  }

  if (timeoutId.value) clearTimeout(timeoutId.value)
  timeoutId.value = setTimeout(() => {
    localLoading.value = false
    timeoutId.value = null
  }, 500)
}

onBeforeUnmount(() => {
  if (timeoutId.value) clearTimeout(timeoutId.value)
})

// What the card's heading says, and its switch with it.
const name = computed(() => props.topic.translations[locale.value]?.name || props.topic.slug)

const categoryColor = computed(() => {
  const colorMap: Record<TopicCategory, 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'> = {
    MARKETING: 'primary',
    PRODUCT: 'info',
    ACCOUNT: 'secondary',
    SYSTEM: 'warning',
    NEWSLETTER: 'success',
    PROMOTIONAL: 'error',
    OTHER: 'neutral',
  }
  return props.topic.category ? colorMap[props.topic.category] : 'neutral'
})

const categoryLabel = computed(() => {
  return props.topic.category ? t(`categories.${props.topic.category}`) : t('categories.OTHER')
})
</script>

<template>
  <UCard variant="subtle" class="h-full">
    <template #header>
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0 flex-1">
          <h3 class="truncate text-base font-semibold text-default">
            {{ name }}
          </h3>
          <div class="mt-1 flex items-center gap-2">
            <UBadge
              v-if="topic.category"
              :color="categoryColor"
              variant="soft"
              size="sm"
            >
              {{ categoryLabel }}
            </UBadge>
            <UBadge
              variant="subtle"
              color="neutral"
              size="sm"
              :icon="'i-heroicons-users'"
            >
              {{ topic.subscriberCount }}
            </UBadge>
          </div>
        </div>
        <USwitch
          :model-value="isSubscribed"
          :loading="isToggling"
          :disabled="isToggling"
          :aria-label="name"
          color="success"
          size="md"
          @update:model-value="handleToggle"
        />
      </div>
    </template>

    <div class="text-sm text-muted">
      {{ topic.translations[locale]?.description || t('noDescription') }}
    </div>

    <template v-if="topic.requiresConfirmation" #footer>
      <div class="flex items-center gap-2 text-xs text-muted">
        <UIcon name="i-heroicons-information-circle" class="size-4" />
        <span>{{ t('requiresConfirmation') }}</span>
      </div>
    </template>
  </UCard>
</template>

<i18n lang="yaml">
el:
  noDescription: Χωρίς περιγραφή
  requiresConfirmation: Απαιτείται επιβεβαίωση email
  categories:
    MARKETING: Μάρκετινγκ
    PRODUCT: Προϊόντα
    ACCOUNT: Λογαριασμός
    SYSTEM: Σύστημα
    NEWSLETTER: Ενημερωτικό Δελτίο
    PROMOTIONAL: Προωθητικά
    OTHER: Άλλο
en:
  noDescription: No description
  requiresConfirmation: Email confirmation required
  categories:
    MARKETING: Marketing
    PRODUCT: Products
    ACCOUNT: Account
    SYSTEM: System
    NEWSLETTER: Newsletter
    PROMOTIONAL: Promotions
    OTHER: Other
</i18n>
