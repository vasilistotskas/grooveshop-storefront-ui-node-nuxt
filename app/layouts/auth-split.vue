<script lang="ts" setup>
/**
 * The sign-in pages in the Volt design: one question on the screen.
 *
 * Desk: the store's ink panel on the left — logo at the top, its name
 * and its line at the foot — and the form centred on the warm ground on
 * the right; no header, site footer or assistant. Phone: a slim bar with a
 * way back and the logo, then the form; no site footer or tab bar. Both
 * keep the cookie settings under the form.
 *
 * Chosen per request by `middleware/design-layout.global.ts`, never by
 * a page file: a store with its own design keeps its layout.
 */
const { t, locale } = useStoreI18n('layouts/auth-split')
const tenantStore = useTenantStore()
const localePath = useLocalePath()
const router = useRouter()

const storeName = computed(() => tenantStore.storeName || '')

// The panel's photo and line come from the AUTH_PANEL setting, and nothing
// else: without a line it shows none, without a photo it keeps its plain ink.
const { authPanel: panel } = useStoreSettings()
const photo = computed(() => panel.value?.imageUrl || '')
const tagline = computed(() =>
  panel.value ? authPanelTagline(panel.value, locale.value) : '',
)

/** Back to where the shopper came from, or to the shop when they came from outside it. */
function goBack() {
  if (window.history.state?.back) router.back()
  else navigateTo(localePath('index'))
}
</script>

<template>
  <!-- What the window holds beside the page: the bar on a phone, and at the foot
       the cookie settings of a store that has a choice to offer. -->
  <div
    class="
      flex min-h-dvh flex-col [--auth-bar:--spacing(15)]
      lg:grid lg:grid-cols-2 lg:[--auth-bar:0px]
    "
    :class="{ '[--auth-foot:--spacing(17)]': tenantStore.hasOptionalServices }"
  >
    <a
      href="#main-content"
      class="
        sr-only z-50 rounded-md bg-secondary px-4 py-2 text-sm font-medium
        text-(--ui-on-secondary)
        focus:not-sr-only focus:fixed focus:top-2 focus:left-2
      "
    >
      {{ t('a11y.skip_to_content') }}
    </a>

    <header
      class="
        flex h-(--auth-bar) items-center justify-between border-b border-default
        ps-1 pe-2
        lg:hidden
      "
    >
      <UButton
        icon="i-lucide-chevron-left"
        color="neutral"
        variant="ghost"
        square
        :aria-label="t('back')"
        @click="goBack"
      />
      <Anchor
        :to="'index'"
        :aria-label="storeName"
        class="flex min-w-0 items-center"
      >
        <TenantLogo
          :width="120"
          :height="30"
        />
      </Anchor>
      <span
        class="w-11"
        aria-hidden="true"
      />
    </header>

    <aside
      class="
        relative hidden flex-col justify-between overflow-hidden bg-inverted
        p-12 text-inverted
        lg:flex
      "
    >
      <!-- `sizes` names a breakpoint (`lg:50vw`): a bare `50vw` is read as a
           size of 50 in a screen that does not exist, and the srcset comes out
           as 1w and 2w. Lazy, so a phone, where this panel is hidden, never
           fetches it. -->
      <ImgWithFallback
        v-if="photo"
        :src="photo"
        alt=""
        :width="960"
        :height="1080"
        sizes="lg:50vw"
        fit="cover"
        loading="lazy"
        class="absolute inset-0 size-full object-cover"
      />
      <div
        v-if="photo"
        aria-hidden="true"
        class="
          absolute inset-0 bg-linear-to-t from-inverted/90 via-inverted/0
          via-45% to-inverted/15
        "
      />
      <Anchor
        :to="'index'"
        :aria-label="storeName"
        class="relative flex items-center self-start"
      >
        <TenantLogo
          :width="150"
          :height="36"
          inverted
        />
      </Anchor>
      <div class="relative flex flex-col gap-3">
        <UBadge
          v-if="storeName"
          :label="storeName"
          color="neutral"
          class="self-start bg-volt text-on-volt"
        />
        <p
          v-if="tagline"
          class="
            max-w-130 font-display text-[3.5rem]/none font-bold
            tracking-[-0.02em] text-balance
          "
        >
          {{ tagline }}
        </p>
      </div>
    </aside>

    <div class="flex flex-1 flex-col bg-muted">
      <main
        id="main-content"
        class="
          flex flex-1 flex-col px-4
          *:not-first:mb-12
          lg:px-12
        "
      >
        <StorefrontAuthPage>
          <!-- The page fills what the window has left, whatever the store adds
               after it: the form stands in the same place with its sections and
               without, also when they come late. -->
          <div
            class="
              flex min-h-[calc(100dvh-var(--auth-bar)-var(--auth-foot,0px))]
              shrink-0 justify-center pt-7 pb-12
              lg:items-center lg:py-16
            "
          >
            <slot />
          </div>
        </StorefrontAuthPage>
      </main>
      <!-- No site footer here: the cookie settings, which the banner says are at
           the bottom of every page. -->
      <footer
        v-if="tenantStore.hasOptionalServices"
        class="flex h-(--auth-foot) items-start justify-center"
      >
        <CookieSettingsButton
          class="
            flex min-h-11 items-center text-sm text-muted underline
            underline-offset-4
            hover:text-default
          "
        />
      </footer>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  back: Πίσω
en:
  back: Back
</i18n>
