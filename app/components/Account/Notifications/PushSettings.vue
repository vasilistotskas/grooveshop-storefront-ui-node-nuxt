<script lang="ts" setup>
/**
 * The store's notices on the customer's own devices, on the account's
 * Notifications page of every design: what is sent, a switch for this
 * browser, and the devices that get them. What the browser can do is
 * `useWebPush`'s; where it can do nothing, this draws nothing.
 */
const { t, locale } = useStoreI18n('components/Account/Notifications/PushSettings')
const { state, devices, devicesFailed, sync, loadDevices, enable, disable, remove } = useWebPush()
const { notify } = useApiError()

const titleId = useId()
const removing = ref<number | null>(null)

const switchable = computed(() => state.value === 'on' || state.value === 'off' || state.value === 'busy')

async function toggle(on: boolean) {
  try {
    // `enable` asks the browser's question, so nothing is awaited before it.
    await (on ? enable() : disable())
  }
  catch (error) {
    notify('web-push:switch', error, { title: t(on ? 'error.enable' : 'error.disable') })
  }
  await loadDevices()
}

async function removeDevice(device: PushDevice) {
  removing.value = device.id
  try {
    await remove(device)
  }
  catch (error) {
    notify('web-push:remove', error, { title: t('error.remove') })
  }
  finally {
    removing.value = null
  }
}

const nameOf = (device: PushDevice) => device.family || t('devices.unknown')

onMounted(() => {
  void sync()
})
</script>

<template>
  <UCard
    v-if="state !== 'unavailable'"
    as="section"
    :aria-labelledby="titleId"
  >
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-1">
        <h2
          :id="titleId"
          class="font-semibold text-highlighted"
        >
          {{ t('title') }}
        </h2>
        <p class="text-sm text-toned">
          {{ t('lead') }}
        </p>
      </div>

      <USwitch
        v-if="switchable"
        :model-value="state === 'on'"
        :loading="state === 'busy'"
        :disabled="state === 'busy'"
        :label="t('switch')"
        color="neutral"
        @update:model-value="toggle"
      />

      <div
        v-else-if="state === 'homeScreen'"
        class="flex flex-col gap-2 text-sm"
      >
        <p>{{ t('home_screen.lead') }}</p>
        <ol class="list-decimal ps-5">
          <li>{{ t('home_screen.share') }}</li>
          <li>{{ t('home_screen.add') }}</li>
          <li>{{ t('home_screen.open') }}</li>
        </ol>
      </div>

      <p
        v-else
        class="text-sm"
      >
        {{ t('refused') }}
      </p>

      <div
        v-if="devices?.length"
        class="flex flex-col gap-2 border-t border-default pt-4"
      >
        <h3 class="text-sm font-semibold text-highlighted">
          {{ t('devices.title') }}
        </h3>
        <ul class="flex flex-col divide-y divide-default">
          <li
            v-for="device in devices"
            :key="device.id"
            class="flex items-center justify-between gap-3 py-2"
          >
            <div class="min-w-0 text-sm">
              <p class="flex flex-wrap items-center gap-2 text-highlighted">
                <span>{{ nameOf(device) }}</span>
                <UBadge
                  v-if="device.current"
                  :label="t('devices.current')"
                  color="neutral"
                  variant="subtle"
                  size="sm"
                />
              </p>
              <p class="text-muted">
                <template v-if="device.lastDelivered">
                  {{ t('devices.last') }}
                  <ShopTime
                    :datetime="device.lastDelivered"
                    :locale="locale"
                    day="numeric"
                    month="short"
                    hour="2-digit"
                    minute="2-digit"
                  />
                </template>
                <template v-else>
                  {{ t('devices.never') }}
                </template>
              </p>
            </div>
            <UButton
              :label="t('devices.remove')"
              :aria-label="t(device.current ? 'devices.remove_current' : 'devices.remove_named', { device: nameOf(device) })"
              :loading="removing === device.id"
              :disabled="removing !== null"
              color="neutral"
              variant="ghost"
              size="sm"
              @click="() => removeDevice(device)"
            />
          </li>
        </ul>
      </div>

      <div
        v-else-if="devicesFailed"
        class="flex flex-wrap items-center gap-2 text-sm"
      >
        <p>{{ t('devices.failed') }}</p>
        <UButton
          :label="t('devices.retry')"
          color="neutral"
          variant="outline"
          size="sm"
          @click="() => loadDevices()"
        />
      </div>
    </div>
  </UCard>
</template>

<i18n lang="yaml">
el:
  title: Ειδοποιήσεις στη συσκευή σου
  lead: "Στέλνουμε νέα για τις παραγγελίες σου, τα δέματά σου και όταν ένα αγαπημένο σου είναι ξανά διαθέσιμο. Ποτέ προσφορές."
  switch: Ειδοποιήσεις σε αυτή τη συσκευή
  home_screen:
    lead: "Στο iPhone και στο iPad οι ειδοποιήσεις λειτουργούν μόνο όταν το κατάστημα είναι στην οθόνη αφετηρίας:"
    share: Πάτησε «Κοινή χρήση» στο πρόγραμμα περιήγησης.
    add: Διάλεξε «Προσθήκη στην οθόνη αφετηρίας».
    open: Άνοιξε το κατάστημα από το νέο εικονίδιο, συνδέσου και έλα ξανά σε αυτή τη σελίδα.
  refused: "Οι ειδοποιήσεις έχουν αποκλειστεί για αυτό το κατάστημα. Επίτρεψέ τις από τα δικαιώματα ιστότοπου, στο εικονίδιο δίπλα στη διεύθυνση (σε iPhone και iPad: Ρυθμίσεις, Ειδοποιήσεις), και φόρτωσε ξανά τη σελίδα."
  devices:
    title: Οι συσκευές σου
    current: Αυτή η συσκευή
    unknown: Άγνωστο πρόγραμμα περιήγησης
    last: "Τελευταία ειδοποίηση:"
    never: Καμία ειδοποίηση ακόμα
    remove: Αφαίρεση
    remove_named: "Αφαίρεση: {device}"
    remove_current: "Αφαίρεση: {device}, αυτή η συσκευή"
    failed: Δεν μπορέσαμε να φορτώσουμε τις συσκευές σου.
    retry: Δοκίμασε ξανά
  error:
    enable: Οι ειδοποιήσεις δεν ενεργοποιήθηκαν
    disable: Δεν ενημερώθηκε το κατάστημα
    remove: Η συσκευή δεν αφαιρέθηκε
en:
  title: Notifications on your device
  lead: "We send news about your orders, your parcels and when a favourite of yours is back in stock. Never offers."
  switch: Notifications on this device
  home_screen:
    lead: "On iPhone and iPad, notifications work only once the store is on the home screen:"
    share: Tap Share in your browser.
    add: Choose "Add to Home Screen".
    open: Open the store from its new icon, sign in and come back to this page.
  refused: "Notifications are blocked for this store. Allow them in the site's permissions, from the icon beside the address (on iPhone and iPad: Settings, Notifications), then reload the page."
  devices:
    title: Your devices
    current: This device
    unknown: Unknown browser
    last: "Last notification:"
    never: No notification yet
    remove: Remove
    remove_named: "Remove: {device}"
    remove_current: "Remove: {device}, this device"
    failed: We could not load your devices.
    retry: Try again
  error:
    enable: Notifications were not switched on
    disable: The store was not told
    remove: The device was not removed
</i18n>
