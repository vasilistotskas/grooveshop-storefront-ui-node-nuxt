<script lang="ts" setup>
import type { NuxtError } from '#app'

// THIN SHELL by design — nuxt-root.vue STATICALLY imports error.vue, so
// everything written here ships in the entry chunk of every page (the
// full page was 10.5KB minified of the entry, 2026-08-29 audit). The
// actual error page lives in components/ErrorScreen.vue and loads
// through the Lazy auto-wrapper only when an error actually renders;
// nuxt-root mounts us inside the root <Suspense>, so SSR still awaits
// and emits the full error markup. Keep logic out of this file unless
// it must survive a failed chunk load (like the retry below).
const props = defineProps({
  error: Object as () => NuxtError,
})

// The error body resolves like every page body: the platform's unless
// the tenant ships its own (app/utils/variantRegistry.ts). Lazy either
// way, so the entry chunk stays as thin as this shell.
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('error', tenantStore.schemaName))

// `app.vue` does not render here, so the page's `<html lang dir>` is set here.
useHtmlLanguage()

// A direct visit to a gone address already passed `server/plugins/store-redirects.ts`
// before this shell hydrated. A link inside the store did not: the browser drew
// the route itself and hit 404. Ask the server once whether the address moves
// before showing the store's 404, and let it answer the address when it does.
const nuxtApp = useNuxtApp()
const checkRedirect = import.meta.client && !nuxtApp.isHydrating && props.error?.status === 404
/** How long that answer may take. */
const REDIRECT_CHECK_MS = 4000
/** How long nothing is drawn meanwhile: after it the 404 shows, and a redirect that still comes is followed from there. */
const BLANK_MS = 600
const checkingRedirect = ref(checkRedirect)
let redirectCheck: AbortController | undefined
let showAnyway: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  redirectCheck?.abort()
  clearTimeout(showAnyway)
})

// Transient SSR failures (backend readiness gaps during HPA churn —
// prod audit 2026-07-02) reach the visitor as a 5xx error page even
// though the backend recovers within seconds. Retry ONCE via
// reloadNuxtApp: its built-in ttl guard (sessionStorage) ignores a
// second reload request within the window, so a real outage settles
// on this page instead of looping. Skipped in dev so errors stay
// visible while debugging. Lives in the shell, not ErrorScreen, so the
// retry fires even if the lazy chunk fails to load.
onMounted(() => {
  const status = props.error?.status ?? 0
  if (!import.meta.dev && status >= 500) {
    reloadNuxtApp({ ttl: 30000 })
    return
  }
  if (!checkRedirect) return
  const controller = new AbortController()
  redirectCheck = controller
  showAnyway = setTimeout(() => {
    checkingRedirect.value = false
  }, BLANK_MS)
  void (async () => {
    try {
      // A route middleware's 404 pushes the refused address right after `showError`
      // (`nuxt/pages/runtime/plugins/router.js`): wait one microtask so
      // `window.location.href` already names that address.
      await Promise.resolve()
      if (controller.signal.aborted) return
      const response = await fetch(window.location.href, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(REDIRECT_CHECK_MS)]),
      })
      if (controller.signal.aborted) return
      if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
        window.location.reload()
        return
      }
    }
    catch {
      // Network failure, no answer in time, or abort: settle on the store's 404 below.
    }
    if (!controller.signal.aborted) checkingRedirect.value = false
  })()
})
</script>

<template>
  <component
    :is="body"
    v-if="error && !checkingRedirect"
    :error="error"
  />
</template>
