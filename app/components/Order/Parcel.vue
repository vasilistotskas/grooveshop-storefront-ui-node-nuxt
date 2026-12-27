<script lang="ts" setup>
/**
 * The parcel of an order (`useOrderParcel`): the courier, how far it is, its
 * number, where it is collected, the courier's page and the label. One
 * component for every design; the page draws the frame around it.
 *
 * A page whose own timeline tells the scans and the estimated delivery leaves
 * `withTimeline` and `estimate` out. The label is for the order's page in the
 * account: Django refuses it to a guest, whose page is the confirmation.
 */
defineProps<{
  parcel: OrderParcel
  /** The date Django promised, while the order is still coming. */
  estimate?: string | null
  /** The courier's scans, and when the last one came, are told here. */
  withTimeline?: boolean
  /** The courier's label can be downloaded here. */
  withLabel?: boolean
}>()

const { t, locale } = useStoreI18n('components/Order/Parcel')
</script>

<template>
  <div class="flex w-full flex-col gap-4">
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p class="font-semibold text-highlighted">
        {{ parcel.carrier || t('parcel') }}
      </p>
      <UBadge
        v-if="parcel.state"
        :color="parcel.state.color"
        :icon="parcel.state.icon"
        :label="parcel.state.label"
        variant="subtle"
      />
    </div>

    <dl
      v-if="parcel.number || parcel.point || estimate || (withTimeline && parcel.lastUpdate)"
      class="flex flex-col gap-2 text-sm"
    >
      <div
        v-if="parcel.number"
        class="flex flex-wrap justify-between gap-x-4"
      >
        <dt class="text-toned">
          {{ t('number') }}
        </dt>
        <dd
          class="
            ms-auto min-w-0 text-end font-mono font-semibold text-highlighted
          "
        >
          {{ parcel.number }}
        </dd>
      </div>
      <div
        v-if="parcel.point"
        class="flex flex-wrap justify-between gap-x-4"
      >
        <dt class="text-toned">
          {{ t('point') }}
        </dt>
        <dd class="ms-auto min-w-0 text-end">
          <span class="block font-semibold text-highlighted">{{ parcel.point.name }}</span>
          <span class="block text-toned">{{ parcel.point.address }}</span>
        </dd>
      </div>
      <div
        v-if="estimate"
        class="flex flex-wrap justify-between gap-x-4"
      >
        <dt class="text-toned">
          {{ t(parcel.point ? 'estimated_pickup' : 'estimated_delivery') }}
        </dt>
        <dd class="ms-auto text-end">
          <ShopTime
            :datetime="estimate"
            :locale="locale"
            weekday="short"
            day="numeric"
            month="short"
          />
        </dd>
      </div>
      <div
        v-if="withTimeline && parcel.lastUpdate"
        class="flex flex-wrap justify-between gap-x-4"
      >
        <dt class="text-toned">
          {{ t('last_update') }}
        </dt>
        <dd class="ms-auto text-end">
          <ShopTime
            :datetime="parcel.lastUpdate"
            :locale="locale"
            relative
            numeric="auto"
          />
        </dd>
      </div>
    </dl>

    <div
      v-if="parcel.url || (withLabel && parcel.labelUrl)"
      class="flex flex-wrap gap-2"
    >
      <UButton
        v-if="parcel.url"
        :label="t('track', { carrier: parcel.carrier })"
        :to="parcel.url"
        target="_blank"
        rel="noopener noreferrer"
        icon="i-lucide-truck"
        color="neutral"
        variant="outline"
        size="sm"
        class="max-w-full"
        :ui="{ label: 'whitespace-normal' }"
      />
      <UButton
        v-if="withLabel && parcel.labelUrl"
        :label="t('label')"
        :to="parcel.labelUrl"
        target="_blank"
        icon="i-lucide-download"
        color="neutral"
        variant="ghost"
        size="sm"
      />
    </div>

    <UTimeline
      v-if="withTimeline && parcel.scans.length"
      :items="parcel.scans"
      value-key="key"
      size="md"
    >
      <template #date="{ item }">
        <ShopTime
          :datetime="item.date"
          :locale="locale"
          date-style="medium"
          time-style="short"
        />
      </template>
    </UTimeline>
  </div>
</template>

<i18n lang="yaml">
el:
  parcel: Δέμα
  number: Αριθμός αποστολής
  point: Σημείο παραλαβής
  estimated_delivery: Εκτιμώμενη παράδοση
  estimated_pickup: Εκτιμώμενη ετοιμότητα για παραλαβή
  last_update: Τελευταία ενημέρωση
  track: Παρακολούθηση στο {carrier}
  label: Ετικέτα αποστολής
en:
  parcel: Parcel
  number: Tracking number
  point: Pickup point
  estimated_delivery: Estimated delivery
  estimated_pickup: Estimated ready for pickup
  last_update: Last update
  track: Track on {carrier}
  label: Shipping label
</i18n>
