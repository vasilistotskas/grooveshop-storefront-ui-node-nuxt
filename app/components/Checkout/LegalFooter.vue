<script lang="ts" setup>
/**
 * The checkout's foot, as the boards draw it: the documents the shopper
 * agrees to and the store's phone, on one quiet line. The checkout has
 * no site footer, and these are what a shopper looks for before paying.
 * With no site footer it links the withdrawal function itself, which is on
 * every page, and the cookie settings, which the banner says are at the
 * bottom of every page, and says who sells, in the small print of the site
 * footer (N. 4919/2022 art. 22 §3-4 wants it on the e-shop, "σε εμφανές σημείο").
 *
 * Terms and privacy are seeded for every store, so they are always
 * linked, like the site footer does; the return policy only when the
 * store has published one. The phone and the email are the merchant's published
 * contact (`useMerchantIdentity`).
 *
 * Drawn by the default design's frame of the checkout
 * (`Chrome/CheckoutFrame.vue`), below the sections a store adds.
 */
const { t } = useStoreI18n('components/Checkout/LegalFooter')
const localePath = useLocalePath()
const { published } = useFooterContentPages()
const { identity } = useMerchantIdentity()
const tenantStore = useTenantStore()

const links = computed(() => [
  { label: t('terms'), to: localePath('terms-of-use') },
  { label: t('privacy'), to: localePath('privacy-policy') },
  ...(published.value.has(LEGAL_ROUTE_SLUGS['return-policy'])
    ? [{ label: t('returns'), to: localePath('return-policy') }]
    : []),
])

const phone = computed(() => identity.value?.phone?.trim() || null)
const email = computed(() => identity.value?.email?.trim() || null)
</script>

<template>
  <footer class="border-t border-default">
    <UContainer>
      <ul
        class="
          flex flex-wrap items-center justify-center gap-x-5 gap-y-2 py-5
          text-sm text-toned
        "
      >
        <li
          v-for="link in links"
          :key="link.to"
        >
          <ULink
            :to="link.to"
            class="hover:text-highlighted"
          >
            {{ link.label }}
          </ULink>
        </li>
        <li>
          <WithdrawalLink
            class="hover:text-highlighted"
            target="_blank"
          />
        </li>
        <li v-if="tenantStore.hasOptionalServices">
          <CookieSettingsButton class="hover:text-highlighted" />
        </li>
        <li v-if="phone">
          <ULink
            :to="`tel:${phone.replace(/\s+/g, '')}`"
            class="hover:text-highlighted"
          >
            {{ t('help', { phone }) }}
          </ULink>
        </li>
        <li v-if="email">
          <ULink
            :to="`mailto:${email}`"
            class="hover:text-highlighted"
          >
            {{ email }}
          </ULink>
        </li>
      </ul>
      <MerchantIdentity
        class="
          pb-5 text-center text-xs text-muted
          *:[strong]:justify-center
        "
      />
    </UContainer>
  </footer>
</template>

<i18n lang="yaml">
el:
  terms: Όροι χρήσης
  privacy: Πολιτική απορρήτου
  returns: Πολιτική επιστροφών
  help: "Βοήθεια: {phone}"
en:
  terms: Terms of use
  privacy: Privacy policy
  returns: Return policy
  help: "Help: {phone}"
</i18n>
