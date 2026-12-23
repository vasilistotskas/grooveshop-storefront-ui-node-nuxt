import { flushPromises } from '@vue/test-utils'
import { Suspense, createSSRApp, h } from 'vue'
import type { Component, VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'

/** An app that hydrates inside this Nuxt app: its plugins, its composables. */
export function appInNuxt(render: () => VNode) {
  const nuxtApp = useNuxtApp()
  const app = createSSRApp({ render: () => h(Suspense, null, () => render()) })
  const { provides, components, directives, config } = nuxtApp.vueApp._context
  Object.assign(app._context.provides, provides)
  Object.assign(app._context.components, components)
  Object.assign(app._context.directives, directives)
  Object.assign(app.config.globalProperties, config.globalProperties)
  // vue-i18n finds its instance through a symbol it leaves on the app.
  return Object.assign(app, { $nuxt: nuxtApp, __VUE_I18N_SYMBOL__: Reflect.get(nuxtApp.vueApp, '__VUE_I18N_SYMBOL__') })
}

/**
 * Draws `C` as the server does, puts `values` (by field name) in its live
 * HTML as a visitor or their browser would, lets Vue take it over, and
 * answers what those fields hold then.
 */
export async function fillBeforeHydration(C: Component, values: Record<string, string>): Promise<Record<string, string>> {
  const container = document.createElement('div')
  container.innerHTML = await renderToString(appInNuxt(() => h(C)))
  document.body.append(container)
  const field = (name: string) => {
    const found = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`input[name="${name}"]:not([type="hidden"]), textarea[name="${name}"]`)
    if (!found) throw new Error(`no text field "${name}"`)
    return found
  }
  for (const [name, value] of Object.entries(values)) field(name).value = value

  const app = appInNuxt(() => h(C))
  app.mount(container)
  await flushPromises()
  await flushPromises()
  const held = Object.fromEntries(Object.keys(values).map(name => [name, field(name).value]))
  app.unmount()
  container.remove()
  return held
}
