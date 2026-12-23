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
 * Draws `C` as the server does and leaves it there, live HTML that a visitor
 * can reach before any of its scripts have run. `takeOver` lets Vue hydrate
 * it, `submit` sends its form and `remove` takes it off the page.
 */
export async function drawnByTheServer(C: Component) {
  const container = document.createElement('div')
  container.innerHTML = await renderToString(appInNuxt(() => h(C)))
  document.body.append(container)
  let app: ReturnType<typeof appInNuxt> | undefined
  const settle = async () => {
    await flushPromises()
    await flushPromises()
  }
  return {
    container,
    /** The text field or text area named `name`. */
    field(name: string) {
      const found = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`input[name="${name}"]:not([type="hidden"]), textarea[name="${name}"]`)
      if (!found) throw new Error(`no text field "${name}"`)
      return found
    },
    async takeOver() {
      app = appInNuxt(() => h(C))
      app.mount(container)
      await settle()
    },
    async submit() {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await settle()
    },
    remove() {
      app?.unmount()
      container.remove()
    },
  }
}

/**
 * Puts `values` (by field name) in the server's live HTML of `C` as a visitor
 * or their browser would, lets Vue take it over, submits the form and answers
 * what those fields held. A text area shows what was typed even where the form
 * never learned of it: only what is sent tells.
 */
export async function fillBeforeHydration(C: Component, values: Record<string, string>): Promise<Record<string, string>> {
  const page = await drawnByTheServer(C)
  for (const [name, value] of Object.entries(values)) page.field(name).value = value
  await page.takeOver()
  const held = Object.fromEntries(Object.keys(values).map(name => [name, page.field(name).value]))
  await page.submit()
  page.remove()
  return held
}
