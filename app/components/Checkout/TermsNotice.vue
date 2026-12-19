<script lang="ts" setup>
/**
 * The checkout's terms notice: states that placing the order accepts the
 * terms of use and points to the privacy policy (information under art. 13
 * GDPR, not a term to accept), each linked in a new tab so the cart and the
 * filled-in form stay where they are.
 * It also gives the withdrawal information a shopper gets before the
 * contract (art. 6(1)(h) and (i) of Directive 2011/83/EU: the period, who
 * pays the return, where the function is): the locked global texts, the
 * same in every design (`useWithdrawalInformation`).
 *
 * A legal text that changed while the shopper was completing the order
 * (`changed`: read again before the order was sent, or refused by Django
 * as no longer in force) is linked above the notice, for the shopper to
 * read before placing the order again (`useCheckoutLegalTexts`).
 */
const props = withDefaults(defineProps<{
  /** The legal texts that changed since the shopper was shown them. */
  changed?: readonly CheckoutLegalDocumentEnum[]
}>(), { changed: () => [] })

const { t } = useStoreI18n('components/Checkout/TermsNotice')
const localePath = useLocalePath()
const withdrawalInformation = useWithdrawalInformation()

// Each checkout legal text's name, typed by Django's list of them, so a text
// added there fails the type check until it is named here.
const documentNames = computed<Record<CheckoutLegalDocumentEnum, string>>(() => ({
  terms: t('changed_terms'),
  privacy: t('changed_privacy'),
}))

const changedLinks = computed(() => props.changed.flatMap((slug) => {
  const route = legalRouteNameOf(slug)
  return route ? [{ slug, to: localePath(route), name: documentNames.value[slug] }] : []
}))
</script>

<template>
  <div class="flex flex-col gap-3">
    <UAlert
      v-if="changedLinks.length"
      color="warning"
      variant="subtle"
      icon="i-lucide-file-pen-line"
      :title="t('changed')"
      data-testid="checkout-legal-changed"
    >
      <template #description>
        <ul class="flex flex-col gap-1">
          <li
            v-for="link in changedLinks"
            :key="link.slug"
          >
            <ULink
              :to="link.to"
              target="_blank"
              class="font-medium underline"
            >{{ link.name }}</ULink>
          </li>
        </ul>
      </template>
    </UAlert>
    <p class="text-sm text-toned">
      {{ t('before') }}<ULink
        :to="localePath('terms-of-use')"
        target="_blank"
        class="font-medium text-accent underline"
      >{{ t('terms') }}</ULink>{{ t('middle') }}<ULink
        :to="localePath('privacy-policy')"
        target="_blank"
        class="font-medium text-accent underline"
      >{{ t('privacy') }}</ULink>{{ t('after') }}
      {{ withdrawalInformation }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  before: "Με την παραγγελία αποδέχεστε τους "
  terms: Όρους χρήσης
  middle: ". Για το πώς επεξεργαζόμαστε τα στοιχεία σας, δείτε την "
  privacy: Πολιτική απορρήτου
  after: "."
  changed: "Άλλαξαν όσο ολοκληρώνατε την παραγγελία. Διαβάστε τα πριν την υποβάλετε:"
  changed_terms: Όροι χρήσης
  changed_privacy: Πολιτική απορρήτου
en:
  before: "By placing your order you accept the "
  terms: Terms of use
  middle: ". How we use your data is explained in our "
  privacy: Privacy policy
  after: "."
  changed: "These changed while you were completing your order. Read them before you place it:"
  changed_terms: Terms of use
  changed_privacy: Privacy policy
</i18n>
