<script lang="ts" setup>
/**
 * The legal texts that changed while the shopper was completing an order or
 * the purchase of a gift card (read again before it was sent, or refused by
 * Django as no longer in force: `useCheckoutLegalTexts`), each linked in a new
 * tab for the shopper to read before trying again. One alert for every design:
 * each design's terms notice draws it above its own text.
 */
const props = defineProps<{
  /** What the shopper was completing. */
  purchase: PurchaseKind
  /** The legal texts that changed since the shopper was shown them. */
  changed: readonly CheckoutLegalDocumentEnum[]
}>()

const { t } = useStoreI18n('components/Checkout/LegalTextsChanged')
const localePath = useLocalePath()

// Each checkout legal text's name, typed by Django's list of them, so a text
// added there fails the type check until it is named here. A name of its
// own, not the notice's: the notice names them inside its sentence, where
// Greek puts the terms in another case.
const documentNames = computed<Record<CheckoutLegalDocumentEnum, string>>(() => ({
  terms: t('terms'),
  privacy: t('privacy'),
}))

const links = computed(() => props.changed.flatMap((slug) => {
  const route = legalRouteNameOf(slug)
  return route ? [{ slug, to: localePath(route), name: documentNames.value[slug] }] : []
}))
</script>

<template>
  <UAlert
    v-if="links.length"
    color="warning"
    variant="subtle"
    icon="i-lucide-file-pen-line"
    :title="purchase === 'gift_card' ? t('changed_gift_card') : t('changed')"
    data-testid="checkout-legal-changed"
  >
    <template #description>
      <ul class="flex flex-col gap-1">
        <li
          v-for="link in links"
          :key="link.slug"
        >
          <ULink
            :to="link.to"
            target="_blank"
            class="font-medium text-highlighted underline"
          >{{ link.name }}</ULink>
        </li>
      </ul>
    </template>
  </UAlert>
</template>

<i18n lang="yaml">
el:
  changed: "Άλλαξαν όσο ολοκληρώνατε την παραγγελία. Διαβάστε τα πριν την υποβάλετε:"
  changed_gift_card: "Άλλαξαν όσο ολοκληρώνατε την αγορά. Διαβάστε τα πριν πληρώσετε:"
  terms: Όροι χρήσης
  privacy: Πολιτική απορρήτου
en:
  changed: "These changed while you were completing your order. Read them before you place it:"
  changed_gift_card: "These changed while you were completing your purchase. Read them before you pay:"
  terms: Terms of use
  privacy: Privacy policy
</i18n>
