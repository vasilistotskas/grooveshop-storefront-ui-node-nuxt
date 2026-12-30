/** The most earlier turns of a conversation the editor sends with an ask (the gateway holds none; the editor does). */
export const BUILDER_ASSISTANT_HISTORY_MAX = 20

/** The longest message a person sends the assistant, in characters. */
export const BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH = 2000

/** The longest text one earlier turn of the history carries, in characters. */
export const BUILDER_ASSISTANT_TURN_MAX_LENGTH = 8000

/** The assistant's body size the editor's route accepts, in bytes: a whole document and a conversation. */
export const BUILDER_ASSISTANT_BODY_MAX_BYTES = 2 * 1024 * 1024

/** What the assistant is asked to do with the selected node: edit it, or offer alternative versions of it. */
export const BUILDER_ASSISTANT_MODES = ['change', 'ideas'] as const

/**
 * What a design given to the assistant may hold as it is sent, and the whole
 * request that carries it. The gateway sets and enforces them: `.env.example`
 * of grooveshop-agent-gateway, `BUILDER_REFERENCE_MAX_IMAGES`,
 * `_MAX_IMAGE_BYTES`, `_MAX_IMAGE_EDGE` (pixels, wide and tall),
 * `_MAX_HTML_BYTES` and `_MAX_BODY_BYTES`. One changed there changes here.
 */
export const BUILDER_REFERENCE_CAPS = {
  images: 3,
  imageBytes: 3145728,
  imageEdge: 1540,
  htmlBytes: 524288,
  bodyBytes: 17825792,
} as const

/** The image formats the gateway reads in a design, the one tried first in front. */
export const BUILDER_REFERENCE_IMAGE_TYPES = ['image/png', 'image/jpeg'] as const

/** The codes of the gateway's refusals before the stream starts, and of its `error` events (`.claude/rules/builder-assistant-sse.md` of the gateway). */
export const BUILDER_ASSISTANT_ERROR_CODES = [
  'assistant_unavailable',
  'session_expired',
  'cannot_edit',
  'bad_request',
  'budget_exhausted',
  'rate_limited',
  'unavailable',
  'reference_rejected',
  'reference_unreadable',
  'plan_invalid',
  'provider_error',
  'turn_timeout',
  'shutting_down',
  'turn_failed',
] as const
