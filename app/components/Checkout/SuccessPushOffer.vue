<script lang="ts" setup>
/**
 * The thank-you page's one offer of notices to a signed-in buyer whose
 * browser has them off, below the order's own news. Closing it lasts as long
 * as the page does, and nothing is stored; a browser that refused is never
 * asked again (`useWebPush`).
 */
const { t } = useStoreI18n('components/Checkout/SuccessPushOffer')
const { state, refresh, enable } = useWebPush()
const { notify } = useApiError()
const toast = useToast()

const dismissed = ref(false)
/** Keeps the offer up while its own press is under way. */
const pressed = ref(false)

const shown = computed(() => !dismissed.value
  && (state.value === 'off' || (pressed.value && state.value === 'busy')))

async function switchOn() {
  pressed.value = true
  try {
    await enable()
    if (state.value === 'on') toast.add({ title: t('done'), color: 'success' })
  }
  catch (error) {
    notify('web-push:offer', error, { title: t('failed') })
  }
  finally {
    pressed.value = false
  }
}

onMounted(() => {
  void refresh()
})
</script>

<template>
  <UAlert
    v-if="shown"
    :title="t('title')"
    :description="t('lead')"
    :actions="[{ label: t('switch_on'), color: 'neutral', loading: state === 'busy', disabled: state === 'busy', onClick: switchOn }]"
    icon="i-lucide-bell"
    color="neutral"
    variant="subtle"
    close
    @update:open="() => { dismissed = true }"
  />
</template>

<i18n lang="yaml">
el:
  title: Μάθε πότε φτάνει η παραγγελία σου
  lead: "Ειδοποίηση σε αυτή τη συσκευή για τις παραγγελίες σου, τα δέματά σου και όταν ένα αγαπημένο σου είναι ξανά διαθέσιμο. Ποτέ προσφορές."
  switch_on: Ενεργοποίηση
  done: Οι ειδοποιήσεις ενεργοποιήθηκαν
  failed: Οι ειδοποιήσεις δεν ενεργοποιήθηκαν
en:
  title: Know when your order arrives
  lead: "A notification on this device about your orders, your parcels and when a favourite of yours is back in stock. Never offers."
  switch_on: Switch on
  done: Notifications are on
  failed: Notifications were not switched on
</i18n>
