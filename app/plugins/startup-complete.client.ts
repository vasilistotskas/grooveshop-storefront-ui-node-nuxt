/**
 * The last plugin of the chain: when it runs, no plugin threw before it, so
 * the app can start (`createStartupGuard`, storefront#609). Its order is past
 * every Nuxt and module plugin (Nuxt's own last band is 30).
 */
export default defineNuxtPlugin({
  name: 'startup-complete',
  order: 40,
  setup(nuxtApp) {
    nuxtApp.$startupGuard.markPluginsRan()
  },
})
