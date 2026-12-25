<script lang="ts" setup>
/**
 * One of the store's public offers that have a code
 * (`GET /api/promotions`, the same list the page reads), found by its name or
 * its code: a code that is not advertised cannot be put on a page.
 */
const props = defineProps<{
  /** The id of the offer chosen, or none. */
  value: number | undefined
  disabled: boolean
}>()

const emit = defineEmits<{ update: [id: number] }>()

const { t } = useStoreI18n('components/Builder/OfferPicker')
const { data: offers, status, refresh } = usePublicPromotions()

const items = computed(() => (offers.value ?? []).flatMap(({ id, name, code }) => code ? [{ label: name, description: code, value: id }] : []))
/** The chosen offer ended, is no longer listed or lost its code: a publish that still names it is refused. */
const gone = computed(() => status.value === 'success' && props.value !== undefined && !items.value.some(({ value }) => value === props.value))
/** An offer the list does not name (gone, or not read yet) is shown by its id, so it never reads as nothing chosen. */
const shown = computed(() => props.value === undefined || items.value.some(({ value }) => value === props.value)
  ? items.value
  : [{ label: t('offer', { id: props.value }), description: '', value: props.value }, ...items.value])
</script>

<template>
  <div class="flex flex-col gap-1">
    <USelectMenu
      :model-value="value"
      :items="shown"
      value-key="value"
      :filter-fields="['label', 'description']"
      :loading="status === 'pending'"
      :placeholder="t('pick')"
      :search-input="{ placeholder: t('search') }"
      :aria-label="t('pick')"
      :disabled="disabled"
      class="w-full"
      @update:model-value="(id: number) => emit('update', id)"
    >
      <template #empty>
        <div
          v-if="status === 'error'"
          class="flex flex-col items-center gap-1"
        >
          <span role="alert">{{ t('failed') }}</span>
          <UButton
            color="neutral"
            variant="link"
            size="xs"
            :label="t('retry')"
            @click="() => refresh()"
          />
        </div>
        <template v-else>
          {{ t('none') }}
        </template>
      </template>
    </USelectMenu>
    <p
      v-if="gone"
      class="flex items-center gap-1 text-xs text-warning"
    >
      <UIcon
        name="i-lucide-triangle-alert"
        class="size-3.5 shrink-0"
      />
      {{ t('gone') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  pick: Ποια προσφορά
  search: Αναζήτηση με όνομα ή κωδικό
  none: Καμία ενεργή προσφορά με κωδικό που δείχνετε στους πελάτες.
  failed: Οι προσφορές δεν είναι διαθέσιμες τώρα.
  retry: Δοκιμάστε ξανά
  offer: "Προσφορά #{id}"
  gone: Η προσφορά έληξε ή δεν έχει πια κωδικό για τους πελάτες· η δημοσίευση δεν γίνεται μέχρι να την αλλάξετε.
en:
  pick: Which offer
  search: Search by name or code
  none: No live offer with a code you show to customers.
  failed: The offers are not available right now.
  retry: Try again
  offer: "Offer #{id}"
  gone: The offer ended, or has no code for customers any more; publishing is refused until you change it.
</i18n>
