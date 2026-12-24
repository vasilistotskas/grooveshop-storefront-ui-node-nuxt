import { describe, expect, it } from 'vitest'
import { articleSentences, voiceFor } from '~/utils/articleSpeech'

function drawn(html: string): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = html
  return root
}

const voice = (lang: string, localService: boolean, name = lang) =>
  ({ lang, localService, name }) as SpeechSynthesisVoice

describe('articleSentences', () => {
  it('reads headings, paragraphs and list items one sentence at a time, in order', () => {
    const body = drawn(
      '<h2>Τίτλος</h2><p>Πρώτη πρόταση. Δεύτερη<br>πρόταση με <strong>έμφαση</strong>!</p>'
      + '<ul><li>Ένα<ul><li>Μέσα</li></ul></li><li><p>Δύο.</p></li></ul>',
    )

    expect(articleSentences([body], 'el')).toEqual([
      'Τίτλος',
      'Πρώτη πρόταση.',
      'Δεύτερη πρόταση με έμφαση!',
      'Ένα',
      'Μέσα',
      'Δύο.',
    ])
  })

  it('leaves out code, tables, embeds, hidden text and the store\'s own sections', () => {
    const body = drawn(
      '<pre><p>code</p></pre><table><tbody><tr><td><p>cell</p></td></tr></tbody></table>'
      + '<div class="rich-embed"><p>player</p></div><p><span class="embed-external">note</span></p>'
      + '<p aria-hidden="true">hidden</p><div data-listen-skip><p>band</p></div>'
      + '<div>loose text</div><p>Kept.</p>',
    )

    expect(articleSentences([body], 'en')).toEqual(['Kept.'])
  })

  it('reads an FAQ\'s question before its answer', () => {
    const body = drawn('<details class="mce-accordion"><summary>Ερώτηση;</summary><p>Όχι, ποτέ.</p></details>')

    expect(articleSentences([body], 'el')).toEqual(['Ερώτηση;', 'Όχι, ποτέ.'])
  })

  it('reads text that sits directly in a quote or a definition list', () => {
    const body = drawn('<blockquote>Quoted.</blockquote><dl><dt>Term</dt><dd>Meaning.</dd></dl>')

    expect(articleSentences([body], 'en')).toEqual(['Quoted.', 'Term', 'Meaning.'])
  })

  it('reads the parts in the order given, a part that is itself a heading included', () => {
    const title = document.createElement('h1')
    title.textContent = 'The title'

    expect(articleSentences([title, drawn('<p>The text.</p>')], 'en')).toEqual(['The title', 'The text.'])
  })

  it('does not count a block above the part as one of its own', () => {
    const outer = drawn('<li><div>not a block</div></li>')

    expect(articleSentences([outer.querySelector('div')!], 'en')).toEqual([])
  })
})

describe('voiceFor', () => {
  it('prefers the device\'s own voice of the language, whatever its separator', () => {
    const own = voice('el_GR', true)

    expect(voiceFor([voice('en-US', true), voice('el-GR', false), own], 'el')).toBe(own)
  })

  it('takes a remote voice of the language when the device has none', () => {
    const remote = voice('el-GR', false)

    expect(voiceFor([voice('en-US', true), remote], 'el')).toBe(remote)
  })

  it('answers none for a language no voice speaks', () => {
    expect(voiceFor([voice('en-US', true)], 'el')).toBeUndefined()
  })
})
