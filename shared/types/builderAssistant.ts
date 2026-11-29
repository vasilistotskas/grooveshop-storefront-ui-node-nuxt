import type { BUILDER_ASSISTANT_MODES } from '../constants/builderAssistant'

/** What the assistant is asked to do with the selected node: edit it, or offer alternative versions of it. */
export type BuilderAssistantMode = (typeof BUILDER_ASSISTANT_MODES)[number]
