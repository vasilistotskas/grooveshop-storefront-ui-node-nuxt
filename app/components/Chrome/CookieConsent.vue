<script setup lang="ts">
/**
 * The cookie banner: what the shop uses cookies for, the two answers at
 * equal weight (the same colour and variant, HDPA 1/2020 §Γ7) — necessary
 * only, or all — and the way into the choices.
 * It stays until the visitor decides. A store with no optional service
 * (`tenantStore.hasOptionalServices`) sets nothing optional, so it asks
 * nothing and draws no banner. The preferences
 * (`Cookie/Preferences.vue`) open from here and from the footer.
 *
 * A card, not a full-width bar: in the bottom-left corner on a wide
 * screen, inset from the edges on a phone, where all three buttons fit
 * at 360px.
 */
const { t } = useStoreI18n('components/Chrome/CookieConsent')
const localePath = useLocalePath()
const tenantStore = useTenantStore()
const { isConsentGiven, isModalActive } = useCookieControl()
const { acceptAll, necessaryOnly } = useCookieConsent()
useCookieConsentSync()
</script>

<template>
  <div>
    <!-- Client-only: the decision lives in the visitor's cookie, but the
         cached routes are rendered once, anonymously, for everyone — a
         server-rendered banner flashed on every returning visit until
         hydration read the cookie and removed it. -->
    <ClientOnly>
      <section
        v-if="tenantStore.hasOptionalServices && !isConsentGiven && !isModalActive"
        aria-labelledby="cookie-consent-title"
        class="
          fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))]
          z-60 flex max-h-[calc(100dvh-1.5rem-env(safe-area-inset-bottom))]
          flex-col gap-3.5 rounded-[1.5rem] bg-default p-5.5 shadow-xl ring
          ring-default
          sm:inset-x-auto sm:inset-s-8 sm:bottom-8 sm:max-h-[calc(100dvh-4rem)]
          sm:w-115
          short:gap-2 short:p-3
        "
      >
        <!-- The text scrolls when a short screen cannot hold it, so the
             answers below stay on screen and every word stays reachable. -->
        <div class="flex min-h-0 flex-col gap-3.5 overflow-y-auto">
          <div class="flex items-center gap-3">
            <span
              class="
                grid size-10 shrink-0 place-items-center rounded-[0.75rem]
                bg-volt text-on-volt
                short:hidden
              "
            >
              <UIcon
                name="i-lucide-cookie"
                class="size-5"
              />
            </span>
            <h2
              id="cookie-consent-title"
              class="text-[1.0625rem] font-bold text-highlighted"
            >
              {{ t('title') }}
            </h2>
          </div>

          <p class="text-sm text-muted">
            {{ t('body', { services: tenantStore.optionalServices.join(', ') }) }}
            <ULink
              :to="localePath('cookies-policy')"
              class="
                font-semibold text-accent
                hover:underline
              "
            >
              {{ t('policy') }}
            </ULink>
          </p>
        </div>

        <!-- Side by side while both labels fit, one above the other when
             they do not — never a truncated answer. -->
        <div class="flex shrink-0 flex-wrap gap-2">
          <UButton
            color="neutral"
            variant="outline"
            class="flex-auto justify-center"
            :label="t('necessary_only')"
            @click="necessaryOnly"
          />
          <UButton
            color="neutral"
            variant="outline"
            class="flex-auto justify-center"
            :label="t('accept_all')"
            @click="acceptAll"
          />
        </div>
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          class="shrink-0 justify-center"
          :label="t('customise')"
          @click="() => { isModalActive = true }"
        />
      </section>
    </ClientOnly>

    <LazyCookiePreferences v-if="isModalActive" />
  </div>
</template>

<i18n lang="yaml">
el:
  title: Τα cookies, με δυο λόγια
  body: "Χρησιμοποιούμε τα απαραίτητα cookies για να λειτουργεί το κατάστημα. Αν συμφωνείς, χρησιμοποιούμε και cookies και παρόμοιες τεχνολογίες για στατιστικά και για τη μέτρηση και εξατομίκευση διαφημίσεων, μέσω τρίτων παρόχων ({services}), ορισμένοι από τους οποίους διαβιβάζουν δεδομένα εκτός ΕΕ. Μπορείς να αλλάξεις ή να ανακαλέσεις την επιλογή σου οποτεδήποτε από το κάτω μέρος κάθε σελίδας."
  policy: Πολιτική cookies
  necessary_only: Μόνο τα απαραίτητα
  accept_all: Αποδοχή όλων
  customise: Προσαρμογή
en:
  title: Cookies, briefly
  body: "We use necessary cookies to run the shop. If you agree, we also use cookies and similar technologies for analytics and to measure and personalise ads, through third-party providers ({services}), some of which transfer data outside the EU. You can change or withdraw your choice at any time from the bottom of every page."
  policy: Cookie policy
  necessary_only: Necessary only
  accept_all: Accept all
  customise: Customise
</i18n>
