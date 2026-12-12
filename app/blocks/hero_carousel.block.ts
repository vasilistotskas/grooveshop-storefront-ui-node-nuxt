import * as z from 'zod'

/**
 * The page's lead carousel. With slides, each owns its copy and destination;
 * without, the flat image lists are drawn (`artworks`, a phone's own crops at
 * the same positions in `mobileArtworks`). 0 is no autoplay, and the component
 * pauses under reduced motion either way.
 */
export default defineBlock({
  type: 'hero_carousel',
  purpose: `The lead of a page as a carousel of full-width slides, each with its own picture, copy, buttons and destination, with optional autoplay in a banner or square shape; webside instead draws a plain carousel of banner pictures (a phone's own crops) with one shared link and no copy, buttons or autoplay. Use it where a page opens with several promotions or editorial pictures.`,
  version: 3,
  kinds: ['section'],
  schema: z.object({
    autoplayMs: z.union([z.literal(0), builderField.integer(3000, 15000)]).optional(),
    aspect: z.enum(['banner', 'square']).optional(),
    artworks: z.array(builderField.ref('media', { onMissing: 'empty' })).max(10).optional(),
    mobileArtworks: z.array(builderField.ref('media', { onMissing: 'empty' })).max(10).optional(),
    link: builderField.link().optional(),
  }),
  upgrade: { 1: upgradeLeavingOutDefaults({ '/aspect': 'wide' }), 2: upgradeLeavingOut(['/images', '/mobileImages']) },
  limits: { maxBlocks: 8 },
  // Slides at level 2, each slide's static parts (buttons and picture) at level 3.
  children: { allowed: ['hero_slide'], maxDepth: 2 },
  childList: { hero_slide: 'slides' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: {
    category: 'hero',
    designSettings: {
      webside: ['artworks', 'mobileArtworks', 'link'],
    },
  },
})
