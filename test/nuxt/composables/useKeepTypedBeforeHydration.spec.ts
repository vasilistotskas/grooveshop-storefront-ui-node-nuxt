import { describe, it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { Suspense, createSSRApp, defineAsyncComponent, defineComponent, h, nextTick, reactive } from 'vue'
import type { HydrationStrategy, VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { UInputNumber, UPinInput } from '#components'
import { appInNuxt } from '~~/test/helpers/hydration'

/**
 * A form that hydrates lazily, as a builder section under
 * `hydrateOnVisible` or a `hydrate-on-visible` element does: the server's
 * HTML is live, a visitor types into it, and only then does Vue take it
 * over. Its fields are bound with `:value`, as Nuxt UI's `UInput` binds
 * them, which is what Vue's hydration overwrites. Its root is another
 * component, as the newsletter band's is (`PageSectionBand`), and its
 * setup may await, as every newsletter form's does.
 */
let state: { email: string, phone: string, consent: boolean }

const Band = defineComponent({
  setup: (_, { slots }) => () => h('section', slots.default?.()),
})

const fields = () => [
  h('input', { name: 'email', type: 'email', value: state.email, onInput: (event: Event) => { state.email = (event.target as HTMLInputElement).value } }),
  h('input', { name: 'phone', type: 'tel', value: state.phone, onInput: (event: Event) => { state.phone = (event.target as HTMLInputElement).value } }),
  h('input', { name: 'consent', type: 'checkbox', checked: state.consent }),
]

const Form = defineComponent({
  setup() {
    state = reactive({ email: '', phone: '', consent: false })
    useKeepTypedBeforeHydration(state)
    return () => h(Band, () => h('form', fields()))
  },
})

const AwaitingForm = defineComponent({
  async setup() {
    state = reactive({ email: '', phone: '', consent: false })
    useKeepTypedBeforeHydration(state)
    await Promise.resolve()
    return () => h(Band, () => h('form', fields()))
  },
})

/** Server-renders `form` lazily hydrated, lets `type` fill its fields, then hydrates it. */
async function typeThenHydrate(type: (form: HTMLFormElement) => void, form = Form) {
  let hydrateNow: () => void = () => {}
  const strategy: HydrationStrategy = (hydrate) => {
    hydrateNow = hydrate
  }
  const app = () => createSSRApp({
    render: (): VNode => h(Suspense, null, () => h(defineAsyncComponent({ loader: () => Promise.resolve(form), hydrate: strategy }))),
  })
  const container = document.createElement('div')
  container.innerHTML = await renderToString(app())
  document.body.append(container)

  app().mount(container)
  await flushPromises()
  type(container.querySelector('form')!)
  hydrateNow()
  await flushPromises()
  return container.querySelector('form')!
}

describe('useKeepTypedBeforeHydration', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it.each([
    ['a setup that returns at once', Form],
    ['a setup that awaits', AwaitingForm],
  ])('keeps what was typed into a lazily hydrated form, in its fields and its state, for %s', async (_case, component) => {
    const form = await typeThenHydrate((form) => {
      form.querySelector<HTMLInputElement>('[name="email"]')!.value = 'ena@example.gr'
      form.querySelector<HTMLInputElement>('[name="phone"]')!.value = '+30 210 0000000'
    }, component)

    expect(form.querySelector<HTMLInputElement>('[name="email"]')!.value).toBe('ena@example.gr')
    expect(form.querySelector<HTMLInputElement>('[name="phone"]')!.value).toBe('+30 210 0000000')
    expect({ ...state }).toEqual({ email: 'ena@example.gr', phone: '+30 210 0000000', consent: false })
  })

  // A page mounts once every async part of it is there, which can be long
  // after the form itself went live: `onMounted` comes only then.
  describe('while another part of the page is still loading', () => {
    /** Hydrates the form beside a part that waits, typed into before; `loaded` lets that part go on. */
    async function hydrateBesidePending(typed: string, onKept?: (kept: Readonly<Record<string, string>>) => void) {
      let loaded: () => void = () => {}
      const Pending = defineComponent({
        async setup() {
          await waits
          return () => h('p')
        },
      })
      const Page = defineComponent({
        setup() {
          state = reactive({ email: '', phone: '', consent: false })
          useKeepTypedBeforeHydration(state, onKept)
          return () => h('div', [h('form', fields()), h(Pending)])
        },
      })
      const app = () => createSSRApp({ render: () => h(Suspense, null, () => h(Page)) })
      let waits: Promise<void> = Promise.resolve()
      const container = document.createElement('div')
      container.innerHTML = await renderToString(app())
      document.body.append(container)
      waits = new Promise((resolve) => {
        loaded = resolve
      })
      const email = container.querySelector<HTMLInputElement>('[name="email"]')!
      email.value = typed
      app().mount(container)
      await nextTick()
      return { email, loaded }
    }

    it('gives the text back at once, and never over what was typed since', async () => {
      const { email, loaded } = await hydrateBesidePending('ab')
      expect(email.value).toBe('ab')

      email.value = 'abc@x.gr'
      email.dispatchEvent(new Event('input', { bubbles: true }))
      loaded()
      await flushPromises()

      expect(state.email).toBe('abc@x.gr')
      expect(email.value).toBe('abc@x.gr')
    })

    // A step can leave the page before that: nothing later would tell.
    it('tells what was kept at once, with the state already written, and only once', async () => {
      const told: unknown[] = []
      const { loaded } = await hydrateBesidePending('ab', kept => told.push([kept, state.email]))
      expect(told).toEqual([[{ email: 'ab' }, 'ab']])

      loaded()
      await flushPromises()

      expect(told).toEqual([[{ email: 'ab' }, 'ab']])
    })
  })

  // Before the scripts run nothing moves to the next box: a code typed or
  // autofilled there lands in the first one.
  it('spreads a code typed into the first box of a pin input over its boxes', async () => {
    const codeState = reactive({ code: [] as string[] })
    const Code = defineComponent({
      setup() {
        useKeepTypedBeforeHydration(codeState)
        return () => h('form', [h(UPinInput, {
          'name': 'code',
          'length': 6,
          'modelValue': codeState.code,
          'onUpdate:modelValue': (value: unknown) => {
            codeState.code = value as string[]
          },
        })])
      },
    })
    const container = document.createElement('div')
    container.innerHTML = await renderToString(appInNuxt(() => h(Code)))
    document.body.append(container)
    container.querySelector<HTMLInputElement>('input:not([name])')!.value = '482913'

    appInNuxt(() => h(Code)).mount(container)
    await flushPromises()

    expect(codeState.code).toEqual(['4', '8', '2', '9', '1', '3'])
    expect([...container.querySelectorAll<HTMLInputElement>('input:not([name])')].map(box => box.value)).toEqual(['4', '8', '2', '9', '1', '3'])
  })

  // What the input itself would read, had it been typed after hydration
  // (its default step is 1).
  it.each([
    ['whole', 'en', '150', 150],
    ['grouped in English', 'en', '1,000', 1000],
    ['grouped in Greek', 'el', '1.000', 1000],
    ['with a Greek decimal comma, snapped to the step', 'el', '12,5', 13],
  ])('keeps a number typed %s into a number input', async (_case, locale, typed, kept) => {
    const amounts = reactive({ points: undefined as number | undefined })
    const Amount = defineComponent({
      setup() {
        useKeepTypedBeforeHydration(amounts)
        return () => h('form', [h(UInputNumber, {
          'name': 'points',
          'locale': locale,
          'modelValue': amounts.points,
          'onUpdate:modelValue': (value: unknown) => {
            amounts.points = value as number
          },
        })])
      },
    })
    const container = document.createElement('div')
    container.innerHTML = await renderToString(appInNuxt(() => h(Amount)))
    document.body.append(container)
    container.querySelector<HTMLInputElement>('input[role="spinbutton"]')!.value = typed

    appInNuxt(() => h(Amount)).mount(container)
    await flushPromises()

    expect(amounts.points).toBe(kept)
  })

  it('leaves a form nobody typed into as the server drew it', async () => {
    const form = await typeThenHydrate(() => {})

    expect(form.querySelector<HTMLInputElement>('[name="email"]')!.value).toBe('')
    expect({ ...state }).toEqual({ email: '', phone: '', consent: false })
  })

  it('keeps nothing for a form mounted in the browser, which no one could type into before', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    createSSRApp(Form).mount(container)
    await flushPromises()

    expect({ ...state }).toEqual({ email: '', phone: '', consent: false })
  })
})
