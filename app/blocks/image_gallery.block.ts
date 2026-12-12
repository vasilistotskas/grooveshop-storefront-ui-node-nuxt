import * as z from 'zod'

/** A gallery of pictures in two to four columns. */
export default defineBlock({
  type: 'image_gallery',
  purpose: 'A gallery of pictures in two to four columns with an optional title (in ekfyseosfyteias the setting is a tile width, so the number of columns follows the screen). Use it to show a store, a project or a product range in photographs.',
  version: 2,
  kinds: ['section'],
  schema: z.object({
    title: builderField.text(200).optional(),
    surface: builderField.surface().optional(),
    columns: builderField.integer(2, 4).optional(),
  }),
  upgrade: { 1: upgradeLeavingOutDefaults({ '/surface': 'default' }) },
  translatable: ['/title'],
  limits: { maxBlocks: 24 },
  children: { allowed: ['gallery_image'], maxDepth: 1 },
  childList: { gallery_image: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'content' },
})
