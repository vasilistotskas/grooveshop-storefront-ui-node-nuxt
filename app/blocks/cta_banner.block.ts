import * as z from 'zod'

/**
 * One ask, alone on a band. The colour is a surface or the store's own hex.
 * Its button is its static part, a `button` element (version 4 moved its text
 * and link into it); `extras` is its open slot, an `element_group` the
 * merchant fills with elements (version 5).
 */
export default defineBlock({
  type: 'cta_banner',
  purpose: `One heading, one line of text and one button alone on a full-width band, on a surface colour or the store's own colour, inside a dashed box in the magazine look. Use it near the end of a page to ask for a single action. Its extras slot takes a few more elements under the text, such as a badge, a notice or another button.`,
  version: 5,
  kinds: ['section'],
  schema: z.object({
    heading: builderField.text(200).optional(),
    description: builderField.text(1000).optional(),
    backgroundColor: builderField.hexColor().optional(),
    surface: builderField.surface().optional(),
    /** `magazine`: large display headings, generous space and dashed rules. Left out, the look it always had. */
    look: z.enum(['magazine']).optional(),
  }),
  translatable: ['/heading', '/description'],
  static: { primaryButton: 'button', extras: 'element_group' },
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [{ do: 'map', at: '/surface', values: { default: null } }],
    3: [{ do: 'part', slot: 'primaryButton', type: 'button@1', settings: { label: '/buttonText', to: '/buttonLink' } }],
    4: [{ do: 'part', slot: 'extras', type: 'element_group@1', settings: {} }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: {
    title: ['heading'],
    category: 'store',
  },
})
