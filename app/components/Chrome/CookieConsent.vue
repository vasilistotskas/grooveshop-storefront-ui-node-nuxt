<script setup lang="ts">
/**
 * The cookie banner, one for every design: what the necessary cookies do
 * and that, with consent, third-party statistics and advertising cookies
 * are added; the two answers at equal weight (the same colour, variant and
 * size, HDPA 1/2020 §Γ7) — necessary only, or all — and the way into the
 * choices. The providers, the transfer outside the EU and the withdrawal
 * line open in place from "Providers and transfers", so nothing the
 * visitor was told is dropped, only layered.
 * It stays until the visitor decides. A store with no optional service
 * (`tenantStore.hasOptionalServices`) sets nothing optional, so it asks
 * nothing and draws no banner. The preferences
 * (`Cookie/Preferences.vue`) open from here and from the footer.
 *
 * Stacked on the bottom dock (`--dock-stack`, `main.css`) like every other
 * fixed bottom element, so it stands above a tab bar. A compact card inset
 * from the edges on a phone; from `lg` a slim bar
 * across the bottom of the page container, the text, the disclosure and
 * the answers on one row. Both side insets keep clear of the corner buttons
 * (a button's width and a gap each side: the accessibility button and the
 * assistant stand on the same dock at the end of the screen), so the bar
 * stays centred.
 */
const { t } = useStoreI18n('components/Chrome/CookieConsent')
const localePath = useLocalePath()
const tenantStore = useTenantStore()
const { isConsentGiven, isModalActive } = useCookieControl()
const { acceptAll, necessaryOnly } = useCookieConsent()
useCookieConsentSync()

const detailsOpen = ref(false)
const detailsId = useId()

// The banner steps aside while the preferences are open (its card would
// stand above the sheet's overlay), which unmounts the Settings button the
// sheet's focus trap would return to. When the sheet closes without a
// decision the banner is back, and focus goes to that button, not to
// <body>, from where a keyboard visitor would tab through the whole page.
// Only for a sheet opened from here: the footer's entry restores its own.
const settingsButton = useTemplateRef('settingsButton')
let openedHere = false

function openPreferences() {
  openedHere = true
  isModalActive.value = true
}

watch(isModalActive, async (open) => {
  if (open) return
  const returnFocus = openedHere
  openedHere = false
  if (!returnFocus) return
  await nextTick()
  settingsButton.value?.$el.focus()
})
</script>

<template>
  <div>
    <!-- Client-only: the decision lives in the visitor's cookie, but the
         cached routes are rendered once, anonymously, for everyone — a
         server-rendered banner flashed on every returning visit until
         hydration read the cookie and removed it. -->
    <ClientOnly>
      <!-- One grid for both layouts. On a phone its wrapper is `contents`,
           so the title, the text and the disclosure button are rows of
           the card; from `lg` the wrapper is the text block and the
           disclosure button follows the text inline. The card scrolls
           when a short screen cannot hold it, so every answer stays
           reachable. -->
      <section
        v-if="tenantStore.hasOptionalServices && !isConsentGiven && !isModalActive"
        aria-labelledby="cookie-consent-title"
        class="
          fixed inset-x-3 bottom-(--dock-stack) z-60 grid
          max-h-[calc(100dvh-var(--dock-stack)-var(--dock-gap))] grid-cols-2
          gap-x-3 gap-y-1.5 overflow-y-auto rounded-xl bg-default p-3.5
          shadow-xl ring ring-default
          sm:inset-x-auto sm:inset-s-8 sm:w-115
          lg:inset-x-[calc(var(--dock-fab-size)+2*var(--dock-gap))] lg:mx-auto
          lg:w-auto lg:max-w-304 lg:grid-cols-[1fr_auto_auto_auto]
          lg:items-center lg:gap-x-3 lg:px-5 lg:py-4.5
          short:gap-y-2 short:p-3
        "
      >
        <div
          class="
            contents
            lg:col-start-1 lg:row-start-1 lg:block lg:min-w-0
          "
        >
          <div
            class="
              col-span-2 flex items-center gap-2
              lg:mb-1.5
            "
          >
            <UIcon
              name="i-lucide-cookie"
              class="size-5 shrink-0 text-accent"
            />
            <h2
              id="cookie-consent-title"
              class="text-[0.9375rem]/5 font-bold text-highlighted"
            >
              {{ t('title') }}
            </h2>
          </div>

          <p
            class="
              col-span-2 text-sm/5 text-toned
              lg:inline
            "
          >
            {{ t('summary') }}
          </p>

          <UButton
            color="neutral"
            variant="link"
            size="sm"
            class="
              -my-2 min-h-11 justify-self-start px-0 font-semibold
              text-highlighted
              lg:m-0 lg:ms-1 lg:inline-flex lg:min-h-0 lg:align-baseline
            "
            trailing-icon="i-lucide-chevron-down"
            :label="t('providers')"
            :aria-expanded="detailsOpen"
            :aria-controls="detailsId"
            :ui="{ trailingIcon: detailsOpen ? 'rotate-180' : '' }"
            @click="() => { detailsOpen = !detailsOpen }"
          />
        </div>

        <UButton
          ref="settingsButton"
          color="neutral"
          variant="link"
          size="sm"
          class="
            -my-2 min-h-11 justify-self-end px-0 font-semibold text-highlighted
            underline
            lg:col-start-2 lg:row-start-1 lg:my-0 lg:px-3.5
          "
          :label="t('settings')"
          @click="openPreferences"
        />

        <UButton
          color="secondary"
          size="md"
          class="
            order-2 min-h-11 justify-center
            lg:order-0 lg:col-start-3 lg:row-start-1 lg:w-35
          "
          :label="t('reject')"
          @click="necessaryOnly"
        />
        <UButton
          color="secondary"
          size="md"
          class="
            order-2 min-h-11 justify-center
            lg:order-0 lg:col-start-4 lg:row-start-1 lg:w-35
          "
          :label="t('accept')"
          @click="acceptAll"
        />

        <!-- Last in the DOM, so Tab follows what a wide screen draws (below the
             answers); a phone draws it above them (`order-1`). -->
        <div
          v-if="detailsOpen"
          :id="detailsId"
          class="
            order-1 col-span-2 flex flex-col gap-1.5 rounded-lg bg-muted px-3
            py-2.5 text-[0.8125rem]/[1.1875rem] text-toned
            lg:order-0 lg:col-span-4 lg:row-start-2 lg:mt-3
          "
        >
          <p>{{ t('details', { services: tenantStore.optionalServices.join(', ') }) }}</p>
          <ULink
            :to="localePath('cookies-policy')"
            class="
              font-semibold text-accent
              hover:underline
            "
          >
            {{ t('policy') }}
          </ULink>
        </div>
      </section>
    </ClientOnly>

    <LazyCookiePreferences v-if="isModalActive" />
  </div>
</template>

<i18n lang="yaml">
el:
  title: Cookies
  summary: Τα απαραίτητα cookies κρατούν το κατάστημα σε λειτουργία. Αν συμφωνείς, προσθέτουμε εξατομίκευση και cookies τρίτων για στατιστικά και διαφημίσεις.
  providers: Πάροχοι και διαβιβάσεις
  settings: Ρυθμίσεις
  details: "Αν συμφωνείς, χρησιμοποιούμε cookies και παρόμοιες τεχνολογίες για στατιστικά και για τη μέτρηση και εξατομίκευση διαφημίσεων, μέσω τρίτων παρόχων ({services}), ορισμένοι από τους οποίους διαβιβάζουν δεδομένα εκτός ΕΕ. Μπορείς να αλλάξεις ή να ανακαλέσεις την επιλογή σου οποτεδήποτε από το κάτω μέρος κάθε σελίδας."
  policy: Πολιτική cookies
  reject: Απόρριψη
  accept: Αποδοχή
en:
  title: Cookies
  summary: Necessary cookies keep the shop running. If you agree, we add personalisation and third-party cookies for statistics and advertising.
  providers: Providers and transfers
  settings: Settings
  details: "If you agree, we also use cookies and similar technologies for analytics and to measure and personalise ads, through third-party providers ({services}), some of which transfer data outside the EU. You can change or withdraw your choice at any time from the bottom of every page."
  policy: Cookie policy
  reject: Reject
  accept: Accept
</i18n>
