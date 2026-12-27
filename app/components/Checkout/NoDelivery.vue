<script lang="ts" setup>
/**
 * Shown on the checkout page when the store has no shippable countries
 * (`useCheckoutForm`'s `deliveryUnavailable`): for instance when its only
 * courier has no credentials yet. Replaces the step form so the shopper
 * never faces an empty country picker, and surfaces the store's contact
 * details (`useMerchantIdentity`) alongside links to the contact page and
 * back to the cart. Shared across every design.
 */
const { t } = useStoreI18n('components/Checkout/NoDelivery')
const localePath = useLocalePath()
const { identity } = useMerchantIdentity()

const phone = computed(() => identity.value?.phone?.trim() || null)
const email = computed(() => identity.value?.email?.trim() || null)
</script>

<template>
  <section
    aria-labelledby="checkout-no-delivery-title"
    data-testid="checkout-no-delivery"
    class="
      mx-auto flex max-w-xl flex-col items-start gap-4 rounded-[1.25rem]
      bg-default p-6 ring ring-default
      sm:p-8
    "
  >
    <UIcon
      name="i-lucide-truck"
      class="size-8 text-highlighted"
    />
    <h2
      id="checkout-no-delivery-title"
      class="text-2xl font-bold text-balance text-highlighted"
    >
      {{ t('title') }}
    </h2>
    <p class="text-toned">
      {{ t('lead') }}
    </p>

    <ul
      v-if="phone || email"
      class="flex flex-col gap-1.5 text-sm text-highlighted"
    >
      <li v-if="phone">
        <ULink
          :to="`tel:${phone.replace(/\s+/g, '')}`"
          class="
            inline-flex items-center gap-2
            hover:underline
          "
        >
          <UIcon
            name="i-lucide-phone"
            class="size-4 shrink-0 text-toned"
          />
          <span>{{ phone }}</span>
        </ULink>
      </li>
      <li v-if="email">
        <ULink
          :to="`mailto:${email}`"
          class="
            inline-flex items-center gap-2
            hover:underline
          "
        >
          <UIcon
            name="i-lucide-mail"
            class="size-4 shrink-0 text-toned"
          />
          <span>{{ email }}</span>
        </ULink>
      </li>
    </ul>

    <div class="flex flex-wrap items-center gap-3 pt-1">
      <UButton
        :label="t('contact')"
        :to="localePath('contact')"
        color="neutral"
        size="lg"
      />
      <UButton
        :label="t('back_to_cart')"
        :to="localePath('cart')"
        color="neutral"
        variant="outline"
        size="lg"
      />
    </div>
  </section>
</template>

<i18n lang="yaml">
el:
  title: Δεν πραγματοποιούνται αποστολές αυτή τη στιγμή
  lead: Το κατάστημα δεν δέχεται παραγγελίες με αποστολή προς το παρόν. Επικοινώνησε μαζί μας για περισσότερες πληροφορίες.
  contact: Επικοινωνία
  back_to_cart: Επιστροφή στο καλάθι
en:
  title: We are not delivering right now
  lead: This store is not taking delivery orders at the moment. Contact us for more information.
  contact: Contact us
  back_to_cart: Back to cart
</i18n>
