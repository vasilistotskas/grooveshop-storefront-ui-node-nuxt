<script lang="ts" setup>
import type { FooterColumn } from '@nuxt/ui'

/**
 * The storefront footer — light and editorial.
 *
 * Desk: the store (logo, its line, whether it is open, phone and email,
 * its social networks) beside the newsletter card; then the Shop and Help columns beside the
 * ways to pay; then a bottom bar with the company and legal links in one
 * row, the seller's legal identity and the language and colour-mode
 * controls.
 *
 * Phone: the newsletter card, Shop and Help as a two-column grid, the
 * company and legal links folded into one row, call and email buttons,
 * the social networks, the opening state, the ways to pay, the legal identity and the
 * controls. The footer keeps clear of the floating tab bar by its own
 * bottom padding.
 *
 * Which links go where is `useFooterNavigation`; which parts the store leaves
 * out are its settings (`footer_menu`). What the law wants on every page is
 * none of them: the seller's identity, phone and email, the withdrawal link,
 * the legal texts and the consent settings. Store-level data only,
 * so the footer renders identically for every visitor and stays inside
 * the cached anonymous page; the per-visitor controls — colour mode and
 * cookie settings — render on the client only.
 */
const props = defineProps<{
  hideIntro?: boolean
  hideNewsletter?: boolean
  hideSocials?: boolean
  hideHours?: boolean
  hidePayments?: boolean
  hideLanguages?: boolean
  hideColorMode?: boolean
}>()

const { t, locale } = useStoreI18n('components/Chrome/Footer')
const tenantStore = useTenantStore()
// Resolved here, not in the tenant store: that store is created by the
// `enforce: 'pre'` tenant plugin, before @nuxtjs/i18n has applied the
// route's locale, so a locale read there renders the default locale's
// line on every page.
const storeDescription = computed(() =>
  tenantStore.config ? localizedStoreDescription(tenantStore.config, locale.value) : '',
)
const { primary, secondary } = useFooterNavigation()
/** Whether the store's own sections stand under the footer: they end the page then. */
const { header, footer } = useNavigation().regions
const footerBelow = footer.below
/** What the header leaves out has its one place on a desktop here, whatever the footer's own settings say: a shopper always has a way to it. */
const showsLanguages = computed(() => !props.hideLanguages || header.settings.value.hideLanguages === true)
const showsColorMode = computed(() => !props.hideColorMode || header.settings.value.hideColorMode === true)
const mark = useBuilderMark()
const onCanvas = useBuilderSurface() === 'canvas'
const { identity } = useMerchantIdentity()
const { isModalActive } = useCookieControl()
const { getPaymentMethodName } = usePaymentMethod()

const mobileBottomNavEnabled = useStorePreference('mobileBottomNav')
const cartEnabled = useStoreFeature('cart')
const giftCardsEnabled = useStoreFeature('giftCards')

/**
 * The payment marks are the store's active pay ways, so the footer can
 * only promise what checkout offers. The list is a cached, per-tenant
 * handler (`server/api/pay-way`), read once per server render. A store
 * without the cart has no checkout: it asks for no pay ways and names no
 * way to pay or carrier.
 *
 * Named the way checkout names them, each way once (`acceptedPayments`,
 * which the cart page and the checkout's first step list too).
 */
const { data: payWays } = await useStorePayWays()

const paymentMarks = computed(() => {
  if (!cartEnabled.value) return []
  return acceptedPayments(
    payWays.value?.results ?? [],
    getPaymentMethodName,
    giftCardsEnabled.value ? t('gift_card') : null,
  )
})

const carrierMarks = computed(() =>
  cartEnabled.value ? tenantStore.shippingCarriers.map(carrier => carrier.name) : [],
)

const primaryColumns = computed<FooterColumn[]>(() =>
  primary.value.map(column => ({
    label: column.label,
    children: column.children.map(link => ({
      ...mark(link),
      label: link.label,
      to: link.to,
      icon: link.icon,
      target: link.to.startsWith('http') ? '_blank' : undefined,
    })),
  })),
)

/** The mark of each column's heading, which UFooterColumns draws from the column given it and hands back to its `column-label` slot. */
const columnMarks = computed(() => new Map(primaryColumns.value.map((column, index) => [column, mark(primary.value[index])])))

/** The column of the first two that the store chose for its legal details, else -1: they stay in the bottom bar. */
const identityColumn = computed(() => primary.value.findIndex(column => column.showsMerchantIdentity))
const COLUMN_UI = {
  label: 'text-xs font-bold tracking-wider text-muted uppercase',
  list: `
    mt-3 space-y-3
    max-sm:space-y-0
  `,
  link: `
    text-[0.9375rem] font-semibold text-default
    hover:text-highlighted
    max-sm:flex max-sm:min-h-11 max-sm:items-center
    lg:font-medium
  `,
}

const currentYear = useShopYear()
const storeName = computed(() => tenantStore.storeName || '')
</script>

<template>
  <!-- No top margin of its own: a page built from bands ends on a band
       that already carries its padding, and a margin here painted a
       strip of bare ground between the last band and the footer. -->
  <UFooter
    :class="[
      'border-t border-default bg-default',
      ...(footerBelow.length ? [] : footerDockClearance(mobileBottomNavEnabled)),
    ]"
    :ui="{
      top: `
        pt-7 pb-0
        lg:pt-18
      `,
      container: `
        flex flex-col gap-3.5 py-4.5
        lg:flex-row lg:items-end lg:justify-between lg:gap-6 lg:pt-5 lg:pb-8
      `,
      left: `
        order-1 mt-0 flex-col items-start justify-start gap-2 text-xs text-muted
      `,
      right: `
        order-2 mt-0 justify-start gap-2
        lg:order-3 lg:flex-none
      `,
    }"
  >
    <template #top>
      <UContainer
        class="
          flex flex-col gap-5
          lg:gap-11
        "
      >
        <div
          class="
            grid items-start gap-5
            lg:grid-cols-[2fr_2.3fr] lg:gap-8
          "
        >
          <div
            class="
              hidden flex-col items-start gap-5
              lg:flex
            "
          >
            <!-- `!w-auto`: Anchor hardcodes `w-full` on its
                 NuxtLinkLocale branch, which in a flex column makes the
                 logo's link span the column. -->
            <Anchor
              v-if="!hideIntro"
              :to="'index'"
              :aria-label="storeName"
              class="w-auto!"
            >
              <TenantLogo
                :width="132"
                :height="34"
              />
              <span class="sr-only">{{ storeName }}</span>
            </Anchor>
            <p
              v-if="!hideIntro && storeDescription"
              class="
                max-w-110 font-display text-3xl/[1.15] font-bold tracking-tight
                text-balance text-highlighted
              "
            >
              {{ storeDescription }}
            </p>
            <FooterHoursBadge v-if="!hideHours" />
            <div
              class="
                flex flex-wrap gap-5 text-sm
                max-sm:gap-y-0
              "
            >
              <a
                v-if="identity?.phone"
                :href="`tel:${identity.phone}`"
                class="
                  flex items-center gap-2
                  hover:underline
                  max-sm:min-h-11
                "
              >
                <UIcon
                  name="i-heroicons-device-phone-mobile"
                  class="size-4"
                />{{ identity.phone }}
              </a>
              <a
                v-if="identity?.email"
                :href="`mailto:${identity.email}`"
                class="
                  flex items-center gap-2
                  hover:underline
                  max-sm:min-h-11
                "
              >
                <UIcon
                  name="i-heroicons-envelope"
                  class="size-4"
                />{{ identity.email }}
              </a>
            </div>
            <ChromeFooterSocials v-if="!hideSocials" />
          </div>
          <ChromeFooterNewsletter v-if="!hideNewsletter" />
        </div>

        <!-- The design's row is Shop · Help · Pay with · Delivered by on
             `1fr 1fr 1.3fr 1fr`: the link columns take the first half,
             the marks the columns' own right slot. The `xl:` classes
             are not repeats — the component's base theme sets
             `xl:grid-cols-3` and `xl:col-span-2`, which an `lg:` class
             cannot override. -->
        <UFooterColumns
          :columns="primaryColumns"
          :as="{ label: 'h2' }"
          :ui="{
            root: `
              lg:grid lg:grid-cols-[2fr_2.3fr] lg:gap-8
              xl:grid-cols-[2fr_2.3fr]
            `,
            center: `
              grid grid-flow-row grid-cols-2 gap-4
              lg:gap-8
              xl:col-span-1
            `,
            right: `
              mt-0 hidden grid-cols-[1.3fr_1fr] items-start gap-8
              lg:grid
            `,
            ...COLUMN_UI,
          }"
        >
          <!-- Only on the editor's preview, where a click on a heading picks its
               column: a store's own page keeps the component's heading. -->
          <template
            v-if="onCanvas"
            #column-label="{ column }"
          >
            <span
              v-bind="columnMarks.get(column)"
              :data-builder-text="mark.text('/label')"
            >{{ column.label }}</span>
          </template>
          <template
            v-if="mark.onCanvas"
            #link-label="{ link }"
          >
            <span :data-builder-text="mark.text('/label')">{{ link.label }}</span>
          </template>
          <!-- The legal details under the store's chosen column: the
               component draws links alone, so each column is one of its own. -->
          <template
            v-if="identityColumn !== -1"
            #default
          >
            <div
              v-for="(column, index) in primaryColumns"
              :key="index"
              class="flex flex-col gap-4"
            >
              <UFooterColumns
                :columns="[column]"
                :as="{ root: 'div', label: 'h2' }"
                :ui="{ root: 'xl:block', ...COLUMN_UI }"
              >
                <template
                  v-if="onCanvas"
                  #column-label
                >
                  <span
                    v-bind="columnMarks.get(column)"
                    :data-builder-text="mark.text('/label')"
                  >{{ column.label }}</span>
                </template>
                <template
                  v-if="mark.onCanvas"
                  #link-label="{ link }"
                >
                  <span :data-builder-text="mark.text('/label')">{{ link.label }}</span>
                </template>
              </UFooterColumns>
              <MerchantIdentity
                v-if="index === identityColumn"
                class="text-xs/relaxed text-muted"
              />
            </div>
          </template>
          <template #right>
            <ChromeFooterMarks
              v-if="!hidePayments"
              :marks="paymentMarks"
              :label="t('pay_with')"
            />
            <div class="flex flex-col items-start gap-3.5">
              <ChromeFooterMarks
                v-if="!hidePayments"
                :marks="carrierMarks"
                :label="t('delivered_by')"
              />
              <UBadge
                v-if="tenantStore.agentCommerceEnabled"
                :label="t('agent_ready')"
                icon="i-heroicons-sparkles"
                class="bg-volt text-on-volt"
              />
            </div>
          </template>
        </UFooterColumns>

        <div
          class="
            flex flex-col gap-5
            lg:hidden
          "
        >
          <!-- Open on the editor's preview, where a click on its button picks the
               footer and opens nothing: the links inside can be picked too. -->
          <UCollapsible
            v-if="secondary.length || tenantStore.hasOptionalServices"
            :default-open="onCanvas"
            :ui="{ content: 'pt-3' }"
          >
            <UButton
              :label="t('footer.company_legal')"
              color="neutral"
              variant="ghost"
              trailing-icon="i-heroicons-plus"
              block
              class="
                h-13 justify-between rounded-none border-y border-default px-0
                text-[0.9375rem] font-bold
                hover:bg-transparent
              "
              :ui="{ trailingIcon: `
                transition-transform
                group-data-[state=open]:rotate-45
              ` }"
            />
            <template #content>
              <ul class="flex flex-col pb-1">
                <li
                  v-for="(link, index) in secondary"
                  :key="index"
                >
                  <ULink
                    v-bind="mark(link)"
                    :data-builder-text="mark.text('/label')"
                    :to="link.to"
                    class="
                      inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem]
                      font-semibold
                    "
                  >
                    <UIcon
                      v-if="link.icon"
                      :name="link.icon"
                      class="size-4 shrink-0"
                    />
                    {{ link.label }}
                  </ULink>
                </li>
                <li v-if="tenantStore.hasOptionalServices">
                  <ClientOnly>
                    <button
                      type="button"
                      class="min-h-11 text-[0.9375rem] font-semibold"
                      @click="() => { isModalActive = true }"
                    >
                      {{ t('cookie_settings') }}
                    </button>
                  </ClientOnly>
                </li>
              </ul>
            </template>
          </UCollapsible>

          <div
            v-if="identity?.phone || identity?.email"
            class="flex gap-2"
          >
            <UButton
              v-if="identity?.phone"
              :to="`tel:${identity.phone}`"
              :label="t('call')"
              icon="i-heroicons-device-phone-mobile"
              color="neutral"
              variant="outline"
              size="sm"
              class="
                flex-1 justify-center
                max-sm:min-h-11
              "
            />
            <UButton
              v-if="identity?.email"
              :to="`mailto:${identity.email}`"
              :label="t('email')"
              icon="i-heroicons-envelope"
              color="neutral"
              variant="outline"
              size="sm"
              class="
                flex-1 justify-center
                max-sm:min-h-11
              "
            />
          </div>

          <ChromeFooterSocials v-if="!hideSocials" />

          <FooterHoursBadge v-if="!hideHours" />

          <ChromeFooterMarks
            v-if="!hidePayments"
            :marks="paymentMarks"
            :label="t('pay')"
            inline
          />

          <ChromeFooterMarks
            v-if="!hidePayments"
            :marks="carrierMarks"
            :label="t('delivered')"
            inline
          />

          <UBadge
            v-if="tenantStore.agentCommerceEnabled"
            :label="t('agent_ready')"
            icon="i-heroicons-sparkles"
            class="self-start bg-volt text-on-volt"
          />
        </div>

        <USeparator />
      </UContainer>
    </template>

    <template #left>
      <nav
        v-if="secondary.length || tenantStore.hasOptionalServices"
        :aria-label="t('footer.company_legal')"
        class="
          hidden flex-wrap items-center gap-2
          lg:flex
        "
      >
        <template
          v-for="(link, index) in secondary"
          :key="index"
        >
          <span
            v-if="index"
            aria-hidden="true"
          >·</span>
          <ULink
            v-bind="mark(link)"
            :data-builder-text="mark.text('/label')"
            :to="link.to"
            class="
              inline-flex items-center gap-1 text-[0.8125rem] font-semibold
              text-toned
              hover:text-highlighted
            "
          >
            <UIcon
              v-if="link.icon"
              :name="link.icon"
              class="size-3.5 shrink-0"
            />
            {{ link.label }}
          </ULink>
        </template>
        <ClientOnly v-if="tenantStore.hasOptionalServices">
          <span
            v-if="secondary.length"
            aria-hidden="true"
          >·</span>
          <button
            type="button"
            class="
              text-[0.8125rem] font-semibold text-toned
              hover:text-highlighted
            "
            @click="() => { isModalActive = true }"
          >
            {{ t('cookie_settings') }}
          </button>
        </ClientOnly>
      </nav>
      <!-- A <div>, not a <p>: the seller identity is an <address>, which
           a paragraph cannot hold. The browser's parser closed the <p>
           before it, so the server's DOM no longer matched the client's
           and every page hydrated with a mismatch. -->
      <div class="leading-relaxed">
        <!-- Seller identity: N. 4919/2022 art. 22 §4 requires it "σε
             εμφανές σημείο"; the footer is on every page, which is also
             what makes it "permanently accessible" under ECD art. 5(1). -->
        <template v-if="identityColumn === -1">
          <MerchantIdentity class="inline" />
          <span
            class="
              hidden
              lg:inline
            "
            aria-hidden="true"
          > · </span>
        </template>
        <span
          class="
            block
            lg:inline
          "
        >© {{ currentYear }} {{ storeName }}</span>
        <span
          class="
            hidden
            lg:inline
          "
          aria-hidden="true"
        > · </span>
        <WithdrawalLink
          class="
            flex min-h-11 items-center font-semibold text-toned underline
            underline-offset-4
            hover:text-highlighted
            lg:inline lg:min-h-0
          "
        />
      </div>
    </template>

    <template #right>
      <LanguageSwitcher v-if="showsLanguages && tenantStore.availableLocales.length > 1" />
      <!-- Content width, not the app config's form-field `w-full`. The
           select is client-only by itself, with a placeholder in SSR. -->
      <UColorModeSelect
        v-if="showsColorMode"
        color="neutral"
        size="sm"
        :ui="{ base: `
          w-auto rounded-full font-semibold
          max-sm:min-h-11
        ` }"
      />
    </template>
  </UFooter>
</template>

<i18n lang="yaml">
el:
  pay_with: Πληρωμή με
  pay: Πληρωμή
  delivered_by: Αποστολή με
  delivered: Αποστολή
  gift_card: Δωροκάρτα
  agent_ready: Έτοιμο για AI agents
  cookie_settings: Ρυθμίσεις cookies
  call: Κλήση
  email: Email
en:
  pay_with: Pay with
  pay: Pay
  delivered_by: Delivered by
  delivered: Delivery
  gift_card: Gift card
  agent_ready: AI-agent ready
  cookie_settings: Cookie settings
  call: Call
  email: Email
</i18n>
