import * as z from 'zod'

/**
 * The page's lead carousel: slides, each with its own picture, copy and
 * destination (version 4 made slides of the flat lists of artworks). 0 is no
 * autoplay, and the component pauses under reduced motion either way.
 */
export default defineBlock({
  type: 'hero_carousel',
  purpose: `The lead of a page as a carousel of full-width slides, each with its own picture (and a phone's own crop), copy, buttons and destination, with optional autoplay in a banner or square shape; slides without copy are plain linked banners. Use it where a page opens with several promotions or editorial pictures.`,
  version: 4,
  kinds: ['section'],
  schema: z.object({
    autoplayMs: z.union([z.literal(0), builderField.integer(3000, 15000)]).optional(),
    aspect: z.enum(['banner', 'square']).optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/aspect', values: { wide: null } }],
    2: [
      { do: 'drop', at: '/images' },
      { do: 'drop', at: '/mobileImages' },
    ],
    3: [{ do: 'artworks' }],
  },
  // The ten pictures a flat list held, beside the eight slides a carousel could hide.
  limits: { maxBlocks: 18 },
  // Slides at level 2, each slide's static parts (buttons and picture) at level 3.
  children: { allowed: ['hero_slide'], maxDepth: 2 },
  childList: { hero_slide: 'slides' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'hero' },
})
