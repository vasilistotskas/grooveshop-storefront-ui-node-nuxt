import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { UAuthForm, UForm, UFormField, UInput, UInputNumber } from '#components'

/** When a form of the shop says what is wrong with a field, so that a press on its button is never lost. */
const WRONG = 'Not an email'
/** Without the types of its generic value, which `h` cannot infer. */
const TextInput: Component = UInput
const SignInForm: Component = UAuthForm
const submitted = vi.fn()
const refused = vi.fn()

const mountForm = async (props: Record<string, unknown> = {}) => {
  const form = ref<{ setErrors: (errors: { name: string, message: string }[]) => void, validate: (options: object) => Promise<unknown> }>()
  const Host = defineComponent(() => {
    const state = reactive({ email: '' })
    const validate = (value: typeof state) => value.email.includes('@') ? [] : [{ name: 'email', message: WRONG }]
    return () => h(UForm, { state, validate, ref: form, id: 'a-form', class: 'a-class', onSubmit: submitted, onError: refused, ...props }, () =>
      h(UFormField, { name: 'email', label: 'Email' }, () => h(TextInput, { 'modelValue': state.email, 'onUpdate:modelValue': (value: string) => { state.email = value } })))
  })
  const wrapper = await mountSuspended(Host, { route: false })
  const field = wrapper.get('input')
  /** Types as a visitor does, and lets what is checked be drawn. */
  const type = async (value: string) => {
    await field.setValue(value)
    await vi.waitFor(() => expect(field.element.value).toBe(value))
    await settle()
  }
  const settle = async () => {
    // The library's check of what is typed waits for a timer of its own, of 0 ms here.
    await new Promise(resolve => setTimeout(resolve))
    await flushPromises()
    await nextTick()
  }
  return { wrapper, field, type, settle, form, said: () => wrapper.text().includes(WRONG) }
}

describe('a form of the shop', () => {
  it('says nothing as a wrong field is typed, changed and left, then says it at the press', async () => {
    const { wrapper, field, type, settle, said } = await mountForm()

    await type('wrong')
    await field.trigger('change')
    await field.trigger('blur')
    await type('wrong still')
    await settle()
    expect(said()).toBe(false)

    await wrapper.get('form').trigger('submit')
    await settle()
    expect(said()).toBe(true)
    expect(refused).toHaveBeenCalledTimes(1)
    expect(submitted).not.toHaveBeenCalled()
  })

  it('takes the words back as the field is put right, though it was never left', async () => {
    const { wrapper, type, settle, said } = await mountForm()
    await wrapper.get('form').trigger('submit')
    await settle()

    await type('me@example.com')
    expect(said()).toBe(false)
    await type('me')
    expect(said()).toBe(true)

    await type('me@example.com')
    await wrapper.get('form').trigger('submit')
    await settle()
    expect(submitted).toHaveBeenCalledTimes(1)
  })

  it('does the same after an error the server or a step\'s own check found', async () => {
    for (const find of ['server', 'step'] as const) {
      const { type, settle, form, said } = await mountForm()
      if (find === 'server') form.value!.setErrors([{ name: 'email', message: WRONG }])
      else await form.value!.validate({ name: 'email' }).catch(() => {})
      await settle()
      expect(said()).toBe(true)

      await type('me@example.com')
      expect(said()).toBe(false)
    }
  })

  describe('while a press is on', () => {
    const NOT_ENOUGH = 'Ten at least'
    const Amount: Component = UInputNumber
    const down = () => window.dispatchEvent(new MouseEvent('mousedown'))
    const settle = async () => {
      await new Promise(resolve => setTimeout(resolve))
      await flushPromises()
    }
    const mountAmount = async (props: Record<string, unknown> = {}) => {
      const wrapper = await mountSuspended(defineComponent(() => {
        const state = reactive({ amount: 1 })
        const validate = (value: typeof state) => value.amount >= 10 ? [] : [{ name: 'amount', message: NOT_ENOUGH }]
        return () => h(UForm, { state, validate, ...props }, () => h(UFormField, { name: 'amount' }, () =>
          h(Amount, { 'modelValue': state.amount, 'onUpdate:modelValue': (value: number) => { state.amount = value } })))
      }), { route: false })
      /** A number field gives its number when it is left. */
      const leaveWith = async (amount: string) => {
        const field = wrapper.get('input')
        field.element.value = amount
        await field.trigger('blur')
        await settle()
      }
      return { wrapper, leaveWith, said: () => wrapper.text().includes(NOT_ENOUGH) }
    }

    it.each(['mouseup', 'dragend', 'keydown'])('leaves what it says of a number as it is, and checks the number at the %s', async (end) => {
      const { wrapper, leaveWith, said } = await mountAmount()
      await wrapper.get('form').trigger('submit')
      await settle()

      down()
      await leaveWith('50')
      expect(said()).toBe(true)
      window.dispatchEvent(new Event(end))
      await settle()
      expect(said()).toBe(false)

      down()
      await leaveWith('5')
      expect(said()).toBe(false)
      window.dispatchEvent(new Event(end))
      await settle()
      expect(said()).toBe(true)

      // With no press on, at once.
      await leaveWith('50')
      expect(said()).toBe(false)
    })

    it('checks nothing once it is let go of in a form that has told nothing yet', async () => {
      const validate = vi.fn(() => [])
      const { leaveWith } = await mountAmount({ validate })
      down()
      await leaveWith('5')
      window.dispatchEvent(new Event('mouseup'))
      await settle()

      expect(validate).not.toHaveBeenCalled()
    })

    it('does the same in a sign-in form', async () => {
      const wrapper = await mountSuspended(defineComponent(() => () => h(SignInForm, {
        fields: [{ name: 'email', type: 'text' as const, label: 'Email' }],
        validate: ({ email }: { email?: string }) => email?.includes('@') ? [] : [{ name: 'email', message: WRONG }],
      })), { route: false })
      await wrapper.get('form').trigger('submit')
      await settle()
      expect(wrapper.text()).toContain(WRONG)

      down()
      await wrapper.get('input').setValue('me@example.com')
      await settle()
      expect(wrapper.text()).toContain(WRONG)
      window.dispatchEvent(new Event('mouseup'))
      await settle()
      expect(wrapper.text()).not.toContain(WRONG)
    })
  })

  it('is the library\'s form in all else', async () => {
    const { wrapper } = await mountForm()

    expect(wrapper.get('form').attributes()).toMatchObject({ id: 'a-form', class: 'a-class', method: 'post' })
  })

  it('leaves a form that says itself when to check as it is', async () => {
    const { field, type, settle, said } = await mountForm({ validateOn: ['blur'] })
    await type('wrong')
    await field.trigger('blur')
    await settle()

    expect(said()).toBe(true)
  })
})
