import { z } from 'zod'
import { BLOCK_TYPE_PATTERN, BUILDER_NODE_ID_PATTERN } from '../constants/builder'
import {
  BUILDER_ASSISTANT_HISTORY_MAX,
  BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH,
  BUILDER_ASSISTANT_MODES,
  BUILDER_ASSISTANT_TURN_MAX_LENGTH,
  BUILDER_REFERENCE_CAPS,
  BUILDER_REFERENCE_IMAGE_TYPES,
} from '../constants/builderAssistant'
import { BUILDER_DOCUMENT_KEY_PATTERN } from '../constants/builderEditor'
import { ZodBuilderDraftWrite } from './builderEditor'

/** One earlier turn of the conversation, which the editor holds and sends back with every ask. */
export const ZodBuilderAssistantTurn = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().max(BUILDER_ASSISTANT_TURN_MAX_LENGTH),
})

/**
 * A page's plan as the assistant reads it off a design, and as the person
 * confirms it: the sections in page order, each a block type of the
 * catalogue, and what no block can show. `textsAreMine` is the person's own
 * answer, which the gateway hands back. Every text is a model's reading of a
 * stranger's file: it is drawn as text only.
 */
export const ZodBuilderAssistantPlan = z.object({
  textsAreMine: z.boolean(),
  sections: z.array(z.object({
    type: z.string().regex(BLOCK_TYPE_PATTERN),
    intent: z.string(),
    textsSeen: z.array(z.string()),
    layoutNotes: z.string(),
  })),
  unmatched: z.array(z.object({ what: z.string(), why: z.string() })),
})

/**
 * `POST /api/builder/assistant`: what the assistant is asked, which the
 * gateway reads as its own request body. `document` is the editor's working
 * copy of `documentKey`, unsaved edits included; `nodeId` the selected node,
 * `null` for the whole document (`ideas` needs one); `locale` the editor's
 * language, for the assistant's own words; `plan` the plan the person
 * confirmed for this document, which a `change` builds from.
 */
export const ZodBuilderAssistantRequest = z.object({
  documentKey: z.string().regex(BUILDER_DOCUMENT_KEY_PATTERN),
  document: ZodBuilderDraftWrite,
  nodeId: z.string().regex(BUILDER_NODE_ID_PATTERN).nullable(),
  mode: z.enum(BUILDER_ASSISTANT_MODES),
  message: z.string().trim().min(1).max(BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH),
  history: z.array(ZodBuilderAssistantTurn).max(BUILDER_ASSISTANT_HISTORY_MAX),
  locale: z.string().min(2).max(15),
  plan: ZodBuilderAssistantPlan.optional(),
})
  .refine(request => request.mode === 'change' || request.nodeId !== null, { message: 'ideas need a selected node', path: ['nodeId'] })
  .refine(request => request.mode === 'change' || request.plan === undefined, { message: 'only a change builds a plan', path: ['plan'] })

/** The characters base64 writes `bytes` in, padding included. */
const base64Length = (bytes: number) => Math.ceil(bytes / 3) * 4

/**
 * The design a page is planned from, as it is sent: pictures of it, top to
 * bottom, already drawn again by the browser, and the text of one HTML file
 * (`''` for none). The caps are the gateway's (`BUILDER_REFERENCE_CAPS`).
 */
export const ZodBuilderReference = z.object({
  images: z.array(z.object({
    mediaType: z.enum(BUILDER_REFERENCE_IMAGE_TYPES),
    data: z.string().min(1).max(base64Length(BUILDER_REFERENCE_CAPS.imageBytes)),
  })).max(BUILDER_REFERENCE_CAPS.images),
  html: z.string().refine(html => new TextEncoder().encode(html).byteLength <= BUILDER_REFERENCE_CAPS.htmlBytes, { message: 'the HTML is too large' }),
  textsAreMine: z.boolean(),
}).refine(reference => reference.images.length > 0 || reference.html !== '', { message: 'a design needs a picture or an HTML file' })

/**
 * `POST /api/builder/assistant/plan`: a design to read into a page's plan,
 * which the gateway reads as its own request body. It writes nothing, so the
 * document itself is not sent.
 */
export const ZodBuilderAssistantPlanRequest = z.object({
  documentKey: z.string().regex(BUILDER_DOCUMENT_KEY_PATTERN),
  mode: z.literal('plan'),
  message: z.string().trim().min(1).max(BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH),
  references: ZodBuilderReference,
  locale: z.string().min(2).max(15),
})

/**
 * A refusal before the stream starts: the gateway's JSON, `{ error, code }`,
 * with `resetsAt` when the month's budget is used up.
 */
export const ZodBuilderAssistantRefusal = z.object({
  code: z.string(),
  error: z.string().optional(),
  resetsAt: z.iso.datetime({ offset: true }).optional(),
})

/** The gateway's one documented 5xx before the stream: Redis or Django could not be asked, so nothing was spent. */
export const ZodBuilderAssistantUnavailable = z.object({
  error: z.string(),
  code: z.literal('unavailable'),
})

const zCopy = { draft: ZodBuilderDraftWrite.shape.draft, i18n: ZodBuilderDraftWrite.shape.i18n }

/**
 * The payload of each event of the assistant's stream, as the gateway's
 * contract states them (`.claude/rules/builder-assistant-sse.md` there): the
 * assistant's words, the tools it runs, the whole copy it has written so far,
 * up to three alternatives, the plan it read off a design, a failure, and the
 * end. An event this build does
 * not know is not one of these, and is ignored.
 */
export const ZodBuilderAssistantPayloads = {
  delta: z.object({ text: z.string() }),
  tool: z.object({
    name: z.string(),
    status: z.enum(['running', 'done', 'error']),
    nodeId: z.string().regex(BUILDER_NODE_ID_PATTERN).optional(),
  }),
  proposal: z.object(zCopy),
  ideas: z.object({
    options: z.array(z.object({ title: z.string(), summary: z.string(), ...zCopy })).min(1).max(3),
  }),
  plan: ZodBuilderAssistantPlan,
  error: z.object({
    message: z.string(),
    code: z.string(),
    retryAfter: z.number().optional(),
    resetsAt: z.iso.datetime({ offset: true }).optional(),
  }),
  done: z.object({}),
} as const

/** An event of the stream with its payload checked, told apart by its name. */
export const ZodBuilderAssistantEvent = z.discriminatedUnion('event', [
  z.object({ event: z.literal('delta'), data: ZodBuilderAssistantPayloads.delta }),
  z.object({ event: z.literal('tool'), data: ZodBuilderAssistantPayloads.tool }),
  z.object({ event: z.literal('proposal'), data: ZodBuilderAssistantPayloads.proposal }),
  z.object({ event: z.literal('ideas'), data: ZodBuilderAssistantPayloads.ideas }),
  z.object({ event: z.literal('plan'), data: ZodBuilderAssistantPayloads.plan }),
  z.object({ event: z.literal('error'), data: ZodBuilderAssistantPayloads.error }),
  z.object({ event: z.literal('done'), data: ZodBuilderAssistantPayloads.done }),
])

export type BuilderAssistantRequest = z.infer<typeof ZodBuilderAssistantRequest>
export type BuilderAssistantPlan = z.infer<typeof ZodBuilderAssistantPlan>
export type BuilderAssistantPlanRequest = z.infer<typeof ZodBuilderAssistantPlanRequest>
export type BuilderReference = z.infer<typeof ZodBuilderReference>
export type BuilderAssistantTurn = z.infer<typeof ZodBuilderAssistantTurn>
export type BuilderAssistantRefusal = z.infer<typeof ZodBuilderAssistantRefusal>
export type BuilderAssistantIdea = z.infer<typeof ZodBuilderAssistantPayloads.ideas>['options'][number]
export type BuilderAssistantStreamError = z.infer<typeof ZodBuilderAssistantPayloads.error>
