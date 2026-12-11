import * as z from 'zod'

/** Prose on a band of its own. The HTML is sanitised on save and again before it reaches the page. */
export default defineBlock({
  type: 'rich_text',
  purpose: 'Prose on a band of its own, with an optional title: headings, paragraphs, lists and links, sanitised on save. Use it for any body of text that the other sections do not cover, such as a policy or a story.',
  version: 1,
  kinds: ['section'],
  schema: z.object({
    title: builderField.text(200).optional(),
    content: builderField.richText(20000).optional(),
  }),
  translatable: ['/title', '/content'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'content' },
})
