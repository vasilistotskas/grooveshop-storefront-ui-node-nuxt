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
 * What a visitor types into for the field `name`: the field itself, or, for
 * a pin or a number input, whose named field is hidden, its boxes or its
 * spin button.
 */
function typedInto(container: Element, name: string): Array<HTMLInputElement | HTMLTextAreaElement> {
  const named = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`input[name="${name}"]:not([type="hidden"]), textarea[name="${name}"]`)
  if (!named) throw new Error(`no text field "${name}"`)
  if (named.getAttribute('aria-hidden') !== 'true') return [named]
  const beside = [...named.parentElement!.children].filter((child): child is HTMLInputElement => child.tagName === 'INPUT' && child !== named)
  if (!beside.length) throw new Error(`nothing to type into beside the hidden field "${name}"`)
  return beside
}

/**
 * The server's render of `render`. It runs in this Nuxt app and
 * `renderToString` stops no component's scope, so what its components
 * registered stays: `release` gives that back, or the next test's component
 * would read their data and their `useState` defaults.
 */
async function renderAsTheServer(render: () => VNode) {
  const nuxtApp = useNuxtApp()
  const defaults = new Map(Object.entries(nuxtApp._state).map(([key, inits]) => [key, new Set(inits?.keys())]))
  const readers = new Map(Object.entries(nuxtApp._asyncData).map(([key, data]) => [key, data?._deps ?? 0]))
  const html = await renderToString(appInNuxt(render))
  const release = () => {
    for (const [key, inits] of Object.entries(nuxtApp._state)) {
      if (!inits) continue
      for (const scope of [...inits.keys()]) if (!defaults.get(key)?.has(scope)) inits.delete(scope)
      if (!inits.size) Reflect.deleteProperty(nuxtApp._state, key)
    }
    for (const [key, data] of Object.entries(nuxtApp._asyncData)) {
      if (!data) continue
      data._deps = readers.get(key) ?? 0
      if (!data._deps) data._off()
    }
  }
  return { html, release }
}

/**
 * Draws `C` as the server does and leaves it there, live HTML that a visitor
 * can reach before any of its scripts have run. `takeOver` lets Vue hydrate
 * it, `submit` sends its form and `remove` takes it off the page.
 */
export async function drawnByTheServer(C: Component, props: Record<string, unknown> = {}) {
  const server = await renderAsTheServer(() => h(C, props))
  const container = document.createElement('div')
  container.innerHTML = server.html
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
      app = appInNuxt(() => h(C, props))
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
      server.release()
    },
  }
}

/**
 * Puts `values` (by field name) in the server's live HTML of `C` as a visitor
 * or their browser would, lets Vue take it over, submits the form and answers
 * what those fields held. A pin's value is typed one character per box. A text
 * area shows what was typed even where the form never learned of it: only what
 * is sent tells.
 */
export async function fillBeforeHydration(C: Component, values: Record<string, string>, props: Record<string, unknown> = {}): Promise<Record<string, string>> {
  const page = await drawnByTheServer(C, props)
  for (const [name, value] of Object.entries(values)) {
    const fields = typedInto(page.container, name)
    fields.forEach((field, index) => {
      field.value = fields.length === 1 ? value : value[index] ?? ''
    })
  }
  await page.takeOver()
  const held = Object.fromEntries(Object.keys(values).map(name => [name, typedInto(page.container, name).map(field => field.value).join('')]))
  if (page.container.querySelector('form')) await page.submit()
  page.remove()
  return held
}
