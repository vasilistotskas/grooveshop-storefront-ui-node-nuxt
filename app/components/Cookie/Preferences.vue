<script setup lang="ts">
/**
 * The cookie preferences: one row per group (`utils/cookieGroups.ts`) with
 * its switch, the necessary groups "always on" without one, and under every
 * row the providers of this store that its categories load. Switches only
 * change the working choice; nothing is decided until "Save choices",
 * "Reject all" or "Accept all" (the last two at equal weight): a switch
 * flipped and abandoned must not grant anything.
 *
 * A bottom sheet on a phone, a modal from `sm` up; one body and one set of
 * answers drawn in both.
 */
import type { CookieGroup } from '~/utils/cookieGroups'

const { t } = useStoreI18n('components/Cookie/Preferences')
const localePath = useLocalePath()
const tenantStore = useTenantStore()
const { isMobile } = useDevice()
const { cookiesEnabledIds, isModalActive, moduleOptions } = useCookieControl()
const { acceptAll, necessaryOnly, save } = useCookieConsent()

const [DefineBody, ReuseBody] = createReusableTemplate()
const [DefineActions, ReuseActions] = createReusableTemplate()

const groups = cookieGroups(moduleOptions.cookies)
const optionalIds = new Set(moduleOptions.cookies.optional.map(cookie => cookie.id))

// The working choice starts from the decision on record, group by group:
// a group counts only when every category of it is on, which is what its
// switch shows. A partial record (one ad category, from the old per-category
// modal) must not survive "Save choices" under a switch that reads off. A
// first visit has no record, so every optional group starts off.
const recorded = new Set(cookiesEnabledIds.value ?? [])
const chosen = ref(new Set(
  groups
    .filter(group => !group.locked && group.ids.every(id => recorded.has(id)))
    .flatMap(group => group.ids)
    .filter(id => optionalIds.has(id)),
))

const isOn = (group: CookieGroup) => group.locked || group.ids.every(id => chosen.value.has(id))

function toggle(group: CookieGroup, on: boolean) {
  const next = new Set(chosen.value)
  for (const id of group.ids) {
    if (on) next.add(id)
    else next.delete(id)
  }
  chosen.value = next
}

const label = (group: CookieGroup) => group.cookie ? t(group.cookie.name) : t(`groups.${group.key}.label`)
const description = (group: CookieGroup) => group.cookie ? t(group.cookie.description ?? '') : t(`groups.${group.key}.description`)
const providers = (group: CookieGroup) => tenantStore.servicesLoadedBy(group.ids).join(', ')

function close() {
  isModalActive.value = false
}

function decide(decision: () => void) {
  decision()
  close()
}
</script>

<template>
  <DefineBody>
    <ul class="flex flex-col divide-y divide-default">
      <li
        v-for="group in groups"
        :key="group.key"
        class="
          py-4
          first:pt-0
        "
      >
        <USwitch
          v-if="!group.locked"
          :model-value="isOn(group)"
          color="secondary"
          :label="label(group)"
          :description="description(group)"
          :ui="{
            root: 'flex-row-reverse items-start justify-between gap-4',
            wrapper: 'ms-0',
            label: 'text-[0.9375rem] font-bold text-highlighted',
            description: 'text-[0.8125rem] text-muted',
          }"
          @update:model-value="(on: boolean) => toggle(group, on)"
        >
          <template
            v-if="providers(group)"
            #description
          >
            {{ description(group) }}
            <span class="mt-1 block text-xs font-semibold text-toned">{{ providers(group) }}</span>
          </template>
        </USwitch>
        <div
          v-else
          class="flex items-start justify-between gap-4"
        >
          <div class="flex flex-col">
            <span class="text-[0.9375rem] font-bold text-highlighted">{{ label(group) }}</span>
            <span class="text-[0.8125rem] text-muted">{{ description(group) }}</span>
          </div>
          <span
            class="pt-0.5 text-xs font-semibold whitespace-nowrap text-toned"
          >{{ t('always_on') }}</span>
        </div>
      </li>
    </ul>

    <p
      v-if="tenantStore.hasOptionalServices"
      class="mt-4 text-xs/[1.0625rem] text-toned"
    >
      {{ t('transfer') }}
      <ULink
        :to="localePath('cookies-policy')"
        class="
          font-semibold text-accent
          hover:underline
        "
        @click="close"
      >
        {{ t('policy') }}
      </ULink>
    </p>
  </DefineBody>

  <DefineActions>
    <div class="grid w-full grid-cols-2 gap-2">
      <UButton
        color="secondary"
        size="md"
        class="min-h-11 justify-center px-2"
        :label="t('reject_all')"
        @click="() => decide(necessaryOnly)"
      />
      <UButton
        color="secondary"
        size="md"
        class="min-h-11 justify-center px-2"
        :label="t('accept_all')"
        @click="() => decide(acceptAll)"
      />
      <UButton
        color="neutral"
        variant="outline"
        size="md"
        class="col-span-2 min-h-11 justify-center"
        :label="t('save')"
        @click="() => decide(() => save([...chosen]))"
      />
    </div>
  </DefineActions>

  <UDrawer
    v-if="isMobile"
    v-model:open="isModalActive"
    :title="t('title')"
    :description="t('description')"
    close
    :ui="{
      content: 'max-h-[92dvh]',
      container: 'min-h-0 gap-0 overflow-y-hidden p-0',
      header: 'border-b border-default py-3 ps-4 pe-2',
      title: 'text-lg font-bold',
      description: 'sr-only',
      body: 'min-h-0 overflow-y-auto px-4 py-3',
      footer: `
        border-t border-default px-4 pt-3
        pb-[calc(1rem+env(safe-area-inset-bottom))]
      `,
    }"
  >
    <template #body>
      <ReuseBody />
    </template>

    <template #footer>
      <ReuseActions />
    </template>
  </UDrawer>

  <UModal
    v-else
    v-model:open="isModalActive"
    :title="t('title')"
    :description="t('description')"
    :ui="{
      ...DIALOG_UI,
      content: `
        ${DIALOG_UI.content}
        max-w-140
      `,
      description: 'sr-only',
    }"
  >
    <template #body>
      <ReuseBody />
    </template>

    <template #footer>
      <ReuseActions />
    </template>
  </UModal>
</template>

<i18n lang="yaml">
el:
  title: Προτιμήσεις cookies
  description: Διάλεξε ποιες κατηγορίες cookies επιτρέπεις. Μπορείς να αλλάξεις την επιλογή σου όποτε θέλεις από το κάτω μέρος κάθε σελίδας.
  always_on: Πάντα ενεργά
  reject_all: Απόρριψη όλων
  accept_all: Αποδοχή όλων
  save: Αποθήκευση επιλογών
  transfer: Ορισμένοι πάροχοι διαβιβάζουν δεδομένα εκτός ΕΕ. Αλλάζεις την επιλογή σου οποτεδήποτε από το κάτω μέρος κάθε σελίδας.
  policy: Πολιτική cookies
  groups:
    necessary:
      label: Απαραίτητα
      description: Καλάθι, ολοκλήρωση αγοράς και σύνδεση. Αν ήρθες με πρόσκληση φίλου, την κρατάμε έως 30 ημέρες. Αν στην εγγραφή αρνηθείς τα email και συνεχίσεις με λογαριασμό άλλης υπηρεσίας, κρατάμε την άρνησή σου έως 30 λεπτά.
    functionality:
      label: Λειτουργικότητα
      description: Θυμούνται τη γλώσσα και τις προτιμήσεις σου.
    analytics:
      label: Στατιστικά
      description: Στατιστικά επισκεψιμότητας με αναγνωριστικό της συσκευής σου και, όπου χρησιμοποιείται, καταγραφή των επισκέψεων για τη βελτίωση των σελίδων.
    advertising:
      label: Διαφήμιση
      description: Μέτρηση και εξατομίκευση διαφημίσεων.
    personalization:
      label: Εξατομίκευση
      description: Θυμάται τα προϊόντα που είδες και όσα αναζήτησες, σε αυτή τη συσκευή.
en:
  title: Cookie preferences
  description: Choose which kinds of cookies you allow. You can change your choice at any time from the bottom of every page.
  always_on: Always on
  reject_all: Reject all
  accept_all: Accept all
  save: Save choices
  transfer: Some providers transfer data outside the EU. You can change your choice at any time from the bottom of every page.
  policy: Cookie policy
  groups:
    necessary:
      label: Necessary
      description: Cart, checkout and sign-in. If you came with a friend's invitation, we keep it for up to 30 days. If you refuse emails at sign-up and continue with an account from another service, we keep your refusal for up to 30 minutes.
    functionality:
      label: Functionality
      description: Remember your language and preferences.
    analytics:
      label: Analytics
      description: Visit statistics using an identifier for your device and, where used, recordings of visits to improve the pages.
    advertising:
      label: Advertising
      description: Measuring and personalising ads.
    personalization:
      label: Personalisation
      description: Remembers the products you viewed and what you searched for, on this device.
</i18n>
