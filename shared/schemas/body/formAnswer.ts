import * as z from 'zod'

/**
 * An answer to a form of a page, and what Django says once it has kept it
 * (`POST /api/v1/forms/answers`, `docs/builder/forms.md` there). Written by
 * hand until Django's schema has the call: `pnpm generate:schema && pnpm
 * openapi-ts && pnpm sync:schema` then gives `zCreateFormAnswerBody` and
 * `zCreateFormAnswerResponse`; then only `ZodFormAnswersFull` stays.
 *
 * The shape alone: whether an answer fits its field is Django's to say, field by
 * field, so nothing here is stricter than it.
 */
const zFormAnswerValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).nullable()

export const ZodFormAnswerBody = z.object({
  answerId: z.uuid(),
  document: z.string().max(80),
  version: z.int().min(1),
  form: z.string().max(64),
  locale: z.string().max(10),
  path: z.string().max(500),
  /** By the id of the field's block; a choice is the id of its option. */
  values: z.record(z.string(), zFormAnswerValue),
  trap: z.string().max(1000),
})

export const ZodFormAnswerTaken = z.object({ answerId: z.uuid() })

/** The one 5xx of the call that is an answer: its body reaches the page, any other's does not. */
export const ZodFormAnswersFull = z.object({ detail: z.string(), code: z.literal('form_answers_full') })

export type FormAnswerBody = z.infer<typeof ZodFormAnswerBody>
