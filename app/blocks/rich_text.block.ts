import * as z from 'zod'

/** Prose on a band of its own. The HTML is sanitised on save and again before it reaches the page. */
export default defineBlock({
  type: 'rich_text',
  purpose: 'Prose on a band of its own, with an optional title: headings, paragraphs, lists and links, sanitised on save, as wide as the page or in a narrow column in the middle of it. Use it for any body of text that the other sections do not cover, such as a policy or a story.',
  version: 1,
  kinds: ['section'],
  schema: z.object({
    title: builderField.text(200).optional(),
    content: builderField.richText(20000).optional(),
    /** `narrow`: the title and the text in a column in the middle of the page, for lines of a length to read. Left out, as wide as the store's pages. */
    width: z.enum(['narrow']).optional(),
  }),
  translatable: ['/title', '/content'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'content' },
})
