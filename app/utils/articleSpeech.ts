/**
 * What is read aloud of a drawn article, and with which voice.
 *
 * The text is taken from the page as drawn, so it is what the reader sees:
 * headings, paragraphs, list items, quotes, definitions and the questions of
 * an FAQ, one sentence at a time. Code blocks, tables, embeds, what is hidden from screen readers and whatever is marked
 * `data-listen-skip` (the store's own sections in the middle of a post) are
 * left out.
 */
const SPOKEN_BLOCKS = 'h1,h2,h3,h4,h5,h6,p,li,summary,blockquote,dt,dd'
const SILENT = 'pre,table,iframe,.rich-embed,.embed-external,[aria-hidden="true"],[data-listen-skip]'

export function articleSentences(roots: readonly HTMLElement[], language: string): string[] {
  const segmenter = new Intl.Segmenter(language, { granularity: 'sentence' })
  const sentences: string[] = []
  for (const root of roots) {
    let block: Element | null = null
    let text = ''
    const flush = () => {
      for (const { segment } of segmenter.segment(text.replace(/\s+/g, ' '))) {
        const sentence = segment.trim()
        if (sentence) sentences.push(sentence)
      }
      text = ''
    }
    const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      // A line break parts two words that no white space does.
      if (node.nodeName === 'BR') text += ' '
      if (node.nodeType !== Node.TEXT_NODE) continue
      const parent = node.parentElement!
      if (parent.closest(SILENT)) continue
      const found = parent.closest(SPOKEN_BLOCKS)
      // `closest` also climbs above the root: only blocks inside it count.
      if (!found || !root.contains(found)) continue
      if (found !== block) {
        flush()
        block = found
      }
      text += node.textContent
    }
    flush()
  }
  return sentences
}

/**
 * A voice of the device for `language`, else any voice for it, else none.
 * A device voice (`localService`) reads on the device; another kind sends
 * the text to the browser's maker.
 */
export function voiceFor(
  voices: readonly SpeechSynthesisVoice[],
  language: string,
): SpeechSynthesisVoice | undefined {
  // Android names a language `el_GR`.
  const speaking = voices.filter(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === language)
  return speaking.find(voice => voice.localService) ?? speaking[0]
}
