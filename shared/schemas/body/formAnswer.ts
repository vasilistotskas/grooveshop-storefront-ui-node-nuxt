import * as z from 'zod'

/** The one 5xx of `POST /api/v1/forms/answers` that is an answer (the store can keep no more): its body reaches the page, any other's does not. */
export const ZodFormAnswersFull = z.object({ detail: z.string(), code: z.literal('form_answers_full') })
