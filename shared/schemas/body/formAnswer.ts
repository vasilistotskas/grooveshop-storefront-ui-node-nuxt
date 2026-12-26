import * as z from 'zod'
import { zCreateFormAnswerBody } from '../../openapi/zod.gen'

/** The one 5xx of `POST /api/v1/forms/answers` that is an answer (the store can keep no more): its body reaches the page, any other's does not. */
export const ZodFormAnswersFull = z.object({ detail: z.string(), code: z.literal('form_answers_full') })

/** What the page sends: the answer as Django takes it, and which customer typed it (none for a guest), which goes no further than the route. */
export const ZodFormAnswerSent = zCreateFormAnswerBody.extend({ customer: z.int().nullable() })
export type FormAnswerSent = z.infer<typeof ZodFormAnswerSent>
