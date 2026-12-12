import * as z from 'zod'

/**
 * One ask, alone on a band. The colour is a surface or the store's own hex.
 * Its button is its static part, a `button` element (version 4 moved its text
 * and link into it).
 */
export default defineBlock({
  type: 'cta_banner',
  purpose: `One heading, one line of text and one button alone on a full-width band, on a surface colour or the store's own colour; ekfyseosfyteias draws them in a dashed box on its fixed paper ground instead. Use it near the end of a page to ask for a single action.`,
  version: 4,
  kinds: ['section'],
  schema: z.object({
    heading: builderField.text(200).optional(),
    description: builderField.text(1000).optional(),
    backgroundColor: builderField.hexColor().optional(),
    surface: builderField.surface().optional(),
  }),
  translatable: ['/heading', '/description'],
  static: { primaryButton: 'button' },
  upgrade: {
    1: upgradeTitleIntoHeading,
    2: upgradeLeavingOutDefaults({ '/surface': 'default' }),
    3: upgradeIntoParts({ primaryButton: { type: 'button@1', settings: { label: '/buttonText', to: '/buttonLink' } } }),
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: {
    title: ['heading'],
    category: 'store',
    designSettings: {
      ekfyseosfyteias: ['heading', 'description', 'primaryButton'],
    },
  },
})
