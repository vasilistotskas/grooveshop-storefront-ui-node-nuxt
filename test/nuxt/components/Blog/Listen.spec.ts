import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Listen from '~/components/Blog/Listen.vue'
import source from '~/components/Blog/Listen.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

const texts = componentTexts(source, 'Listen.vue')

class Utterance {
  voice: SpeechSynthesisVoice | null = null
  lang = ''
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public text: string) {}
}

const GREEK = { lang: 'el-GR', localService: true, name: 'Melina' } as SpeechSynthesisVoice
const ENGLISH = { lang: 'en-US', localService: true, name: 'Samantha' } as SpeechSynthesisVoice

/** A device's speech: what was queued, and its voices, which may arrive late. */
class Synthesis extends EventTarget {
  voices: SpeechSynthesisVoice[] = [GREEK]
  spoken: Utterance[] = []
  cancel = vi.fn()
  getVoices = () => this.voices
  speak = (utterance: Utterance) => {
    this.spoken.push(utterance)
  }
}

let synthesis: Synthesis

beforeEach(() => {
  synthesis = new Synthesis()
  vi.stubGlobal('speechSynthesis', synthesis)
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
})

async function mountListen(language = 'el') {
  const title = document.createElement('h1')
  title.textContent = 'Τίτλος'
  const body = document.createElement('div')
  body.innerHTML = '<p>Πρώτη. Δεύτερη.</p>'
  const wrapper = await mountSuspended(Listen, { route: false, props: { title, body, language } })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountListen>>

const buttons = (wrapper: Wrapper) => wrapper.findAll('button').map(button => button.text())
const press = async (wrapper: Wrapper, key: 'listen' | 'pause' | 'resume' | 'stop') => {
  await wrapper.findAll('button').find(button => button.text() === texts.t(key))!.trigger('click')
}
const said = () => synthesis.spoken.map(utterance => utterance.text)

describe('Blog/Listen', () => {
  it('draws no row on a device that lists no voice of the article\'s language', async () => {
    const wrapper = await mountListen('en')

    expect(wrapper.find('div').exists()).toBe(false)
  })

  it('draws no row on a device without speech', async () => {
    vi.stubGlobal('speechSynthesis', undefined)

    const wrapper = await mountListen()

    expect(wrapper.find('div').exists()).toBe(false)
  })

  it('keeps an unnamed row until the device lists a voice, then draws the button', async () => {
    synthesis.voices = []
    const wrapper = await mountListen()
    expect(buttons(wrapper)).toEqual([])
    expect(wrapper.find('div').exists()).toBe(true)
    expect(wrapper.find('[role="group"]').exists()).toBe(false)

    synthesis.voices = [GREEK]
    synthesis.dispatchEvent(new Event('voiceschanged'))
    await flushPromises()

    expect(buttons(wrapper)).toEqual([texts.t('listen')])
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe(texts.t('group'))
  })

  it('stops when the article turns out to be in another language', async () => {
    synthesis.voices = [GREEK, ENGLISH]
    const wrapper = await mountListen()
    await press(wrapper, 'listen')
    synthesis.cancel.mockClear()

    await wrapper.setProps({ language: 'en' })

    expect(synthesis.cancel).toHaveBeenCalledOnce()
    expect(buttons(wrapper)).toEqual([texts.t('listen')])
  })

  it.each([
    ['the reading ends', () => {
      for (let said = 0; said < 3; said++) synthesis.spoken.at(-1)!.onend!()
    }],
    ['the device fails', () => { synthesis.spoken.at(-1)!.onerror!() }],
  ])('keeps the focus in the row when %s while it is on the stop button', async (_case, finish) => {
    const wrapper = await mountListen()
    document.body.appendChild(wrapper.element)
    await press(wrapper, 'listen')
    wrapper.findAll('button')[1]!.element.focus()

    finish()
    await flushPromises()

    expect(document.activeElement).toBe(wrapper.get('button').element)
    wrapper.element.remove()
  })

  it('says nothing before it is asked', async () => {
    await mountListen()

    expect(said()).toEqual([])
  })

  it('reads the title and the text one sentence at a time, in the article\'s voice', async () => {
    const wrapper = await mountListen()

    await press(wrapper, 'listen')
    expect(said()).toEqual(['Τίτλος'])
    expect(buttons(wrapper)).toEqual([texts.t('pause'), texts.t('stop')])
    expect(synthesis.spoken[0]!.voice).toEqual(GREEK)
    expect(synthesis.spoken[0]!.lang).toBe('el-GR')

    synthesis.spoken.at(-1)!.onend!()
    synthesis.spoken.at(-1)!.onend!()
    synthesis.spoken.at(-1)!.onend!()
    await flushPromises()

    expect(said()).toEqual(['Τίτλος', 'Πρώτη.', 'Δεύτερη.'])
    expect(buttons(wrapper)).toEqual([texts.t('listen')])
  })

  it('pauses and says the same sentence again on resume, whatever the cancelled one reports', async () => {
    const wrapper = await mountListen()
    await press(wrapper, 'listen')
    synthesis.spoken[0]!.onend!()

    await press(wrapper, 'pause')
    expect(buttons(wrapper)).toEqual([texts.t('resume'), texts.t('stop')])
    // The browser reports the end of what was cancelled.
    synthesis.spoken.at(-1)!.onend!()
    await press(wrapper, 'resume')

    expect(said()).toEqual(['Τίτλος', 'Πρώτη.', 'Πρώτη.'])
  })

  it('stops, keeps the focus on the button and starts over', async () => {
    const wrapper = await mountListen()
    document.body.appendChild(wrapper.element)
    await press(wrapper, 'listen')
    synthesis.spoken[0]!.onend!()
    synthesis.cancel.mockClear()

    // A browser gives a pressed button the focus.
    wrapper.findAll('button')[1]!.element.focus()
    await press(wrapper, 'stop')
    await flushPromises()

    expect(synthesis.cancel).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(wrapper.get('button').element)
    await press(wrapper, 'listen')
    expect(said().at(-1)).toBe('Τίτλος')
    wrapper.element.remove()
  })

  it('goes back to the start button when the device fails to speak', async () => {
    const wrapper = await mountListen()
    await press(wrapper, 'listen')

    synthesis.spoken[0]!.onerror!()
    await flushPromises()

    expect(buttons(wrapper)).toEqual([texts.t('listen')])
  })

  it.each([
    ['the article is left', (wrapper: Wrapper) => { wrapper.unmount() }],
    ['the page is left', () => { window.dispatchEvent(new Event('pagehide')) }],
  ])('stops speaking when %s', async (_case, leave) => {
    const wrapper = await mountListen()
    await press(wrapper, 'listen')
    synthesis.cancel.mockClear()

    leave(wrapper)

    expect(synthesis.cancel).toHaveBeenCalledOnce()
  })

  it('leaves another reader of the tab alone when it was never started', async () => {
    const wrapper = await mountListen()

    wrapper.unmount()

    expect(synthesis.cancel).not.toHaveBeenCalled()
  })
})
