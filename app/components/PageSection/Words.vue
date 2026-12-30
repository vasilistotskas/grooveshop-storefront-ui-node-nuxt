<script lang="ts">
import type { FunctionalComponent } from 'vue'

/**
 * Words of a setting that stand bare among others: plain text on the store's
 * pages, and on the editor's preview an element that carries their mark
 * (`useBuilderMark`), to be typed over. `after` is what follows them on the same
 * line: on a page both are one text, as the server writes them and the browser
 * takes them over.
 */
const Words: FunctionalComponent<{ words?: string, pointer: SettingsPointer, after?: string }> = ({ words = '', pointer, after = '' }) => {
  const mark = useBuilderMark()
  return mark.onCanvas && words
    ? [h('span', { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text(pointer) }, words), after]
    : words + after
}
Words.props = ['words', 'pointer', 'after']

export default Words
</script>
