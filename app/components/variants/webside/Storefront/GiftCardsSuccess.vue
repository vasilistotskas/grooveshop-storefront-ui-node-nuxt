<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/GiftCardsSuccess')
const localePath = useLocalePath()

useSeoMeta({
  title: () => t('title'),
})

const { status, timedOut } = useGiftCardPurchaseStatus()
</script>

<template>
  <WebsidePageWrapper class="flex flex-col gap-6">
    <WebsidePageTitle :text="t('title')" />

    <div class="mx-auto w-full max-w-xl">
      <UCard>
        <!-- Paid -->
        <div
          v-if="status === 'PAID'"
          class="space-y-4 py-6 text-center"
        >
          <UIcon
            name="i-heroicons-check-circle"
            class="mx-auto size-12 text-success"
          />
          <h2 class="text-xl font-semibold">
            {{ t('paid.title') }}
          </h2>
          <p class="text-muted">
            {{ t('paid.description') }}
          </p>
        </div>

        <!-- Failed / canceled -->
        <div
          v-else-if="status === 'FAILED' || status === 'CANCELED' || status === 'UNKNOWN'"
          class="space-y-4 py-6 text-center"
        >
          <UIcon
            name="i-heroicons-x-circle"
            class="mx-auto size-12 text-error"
          />
          <h2 class="text-xl font-semibold">
            {{ t('failed.title') }}
          </h2>
          <p class="text-muted">
            {{ t('failed.description') }}
          </p>
          <UButton
            :to="localePath('gift-cards')"
            color="secondary"
            variant="solid"
          >
            {{ t('failed.retry') }}
          </UButton>
        </div>

        <!-- Still pending after the poll budget -->
        <div
          v-else-if="timedOut"
          class="space-y-4 py-6 text-center"
        >
          <UIcon
            name="i-heroicons-clock"
            class="mx-auto size-12 text-warning"
          />
          <h2 class="text-xl font-semibold">
            {{ t('processing.title') }}
          </h2>
          <p class="text-muted">
            {{ t('processing.description') }}
          </p>
        </div>

        <!-- Polling -->
        <div
          v-else
          class="space-y-4 py-6 text-center"
        >
          <UIcon
            name="i-heroicons-arrow-path"
            class="mx-auto size-12 animate-spin text-muted"
          />
          <h2 class="text-xl font-semibold">
            {{ t('pending.title') }}
          </h2>
          <p class="text-muted">
            {{ t('pending.description') }}
          </p>
        </div>
      </UCard>
    </div>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  title: Αγορά δωροκάρτας
  pending:
    title: Επιβεβαίωση πληρωμής…
    description: Επιβεβαιώνουμε την πληρωμή σας — μην κλείσετε τη σελίδα
  paid:
    title: Η αγορά ολοκληρώθηκε!
    description: Η δωροκάρτα θα σταλεί στον παραλήπτη με email. Θα λάβετε απόδειξη αγοράς στο email σας.
  failed:
    title: Η πληρωμή δεν ολοκληρώθηκε
    description: Η πληρωμή απέτυχε ή ακυρώθηκε — δεν έγινε καμία χρέωση
    retry: Δοκιμάστε ξανά
  processing:
    title: Η πληρωμή επεξεργάζεται
    description: Η επιβεβαίωση αργεί περισσότερο από το συνηθισμένο. Μόλις ολοκληρωθεί, η δωροκάρτα θα σταλεί αυτόματα και θα λάβετε απόδειξη με email.
en:
  title: Gift card purchase
  pending:
    title: Confirming payment…
    description: We are confirming your payment — please do not close this page
  paid:
    title: Purchase complete!
    description: The gift card will be sent to the recipient by email. You will receive a purchase receipt by email.
  failed:
    title: Payment did not complete
    description: The payment failed or was cancelled — no charge was made
    retry: Try again
  processing:
    title: Your payment is processing
    description: Confirmation is taking longer than usual. Once it completes, the gift card will be sent automatically and you will receive a receipt by email.
</i18n>
