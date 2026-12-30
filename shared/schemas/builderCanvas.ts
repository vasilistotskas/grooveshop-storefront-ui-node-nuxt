import { z } from 'zod'
import { BUILDER_NODE_ID_PATTERN } from '../constants/builder'
import { BUILDER_CANVAS_CHANNEL } from '../constants/builderEditor'
import { zThemeSettings } from '../theme/settings'
import type { SettingsPointer } from '../types/builder'
import type { BuilderPreviewResponse } from '../types/builderEditor'
import { ZodBuilderPreviewRequest } from './builderEditor'

/**
 * The messages between the editor and its preview (the canvas), one window
 * framing the other on the same origin. Each side takes a message only from
 * the window it expects (the frame's own, or its parent), from its own
 * origin, on this channel, and only if it parses: a message that does not is
 * ignored, never acted on in part.
 */

const message = <Shape extends z.ZodRawShape>(shape: Shape) => z.object({ channel: z.literal(BUILDER_CANVAS_CHANNEL), ...shape })

const zNodeId = z.string().regex(BUILDER_NODE_ID_PATTERN)

/** One text of the page: a setting, by its pointer, of a node. */
const text = { node: zNodeId, pointer: z.custom<SettingsPointer>(value => typeof value === 'string' && value.startsWith('/')) }

/** Where a section is drawn in the canvas's viewport, in its CSS pixels. */
const zBox = z.object({
  node: zNodeId,
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
})

/** What the editor tells the canvas: the working copies to draw, by document key. */
export const ZodBuilderCanvasCommand = z.discriminatedUnion('type', [
  message({ type: z.literal('documents'), documents: ZodBuilderPreviewRequest.shape.documents }),
  /** The page and the menus to draw, as `POST /api/builder/preview` answered the editor: for a private page's preview, which holds no session to ask with (`PRIVATE_PAGES`). */
  message({ type: z.literal('preview'), preview: z.custom<BuilderPreviewResponse>(value => typeof value === 'object' && value !== null && 'pages' in value && 'navigation' in value) }),
  /** The section selected in the editor, or none: the canvas brings it into view and says where it is. With `answersPress` a click on the canvas picked it (`pick`): it stays where it was pressed. */
  message({ type: z.literal('select'), node: zNodeId.nullable(), answersPress: z.boolean() }),
  /** The sections the assistant changed in the copies it was sent, or none: the canvas says where each is drawn. */
  message({ type: z.literal('changed'), nodes: z.array(zNodeId) }),
  /** The theme being edited: the canvas draws the page with it, as the published theme will. */
  message({ type: z.literal('theme'), settings: zThemeSettings }),
  /**
   * The text to type over, as the canvas asked (`editing`, `begin`): what is
   * stored in the language being edited, whatever the page draws for it; how
   * long it may be; whether it may have several lines; and what to call it,
   * in the editor's language. `null` ends the one being typed, as leaving it does.
   */
  message({ type: z.literal('text'), text: z.object({ ...text, value: z.string(), maxLength: z.int().positive().nullable(), multiline: z.boolean(), name: z.string() }).nullable() }),
])

/** What the canvas tells the editor. */
export const ZodBuilderCanvasEvent = z.discriminatedUnion('type', [
  /** It listens: the editor sends the copies to draw. */
  message({ type: z.literal('ready') }),
  /** It drew the copies it was last sent, `readFailed` without what some section of them shows (`previewReadFailed`). */
  message({ type: z.literal('drawn'), readFailed: z.boolean() }),
  /** It could not draw them: it shows the last ones it could. */
  message({ type: z.literal('failed') }),
  /** A link was followed: the canvas stays where it is, and asks the editor to open where it leads. */
  message({ type: z.literal('navigate'), path: z.string().startsWith('/').max(2048) }),
  /** A section was clicked: the editor selects it. */
  message({ type: z.literal('pick'), node: zNodeId }),
  /** Where the section under the pointer and the selected one are drawn now; `null` for none in view. `closes` are the closing buttons of the windows open there, `pressed` the place around the last press on the selected one. */
  message({ type: z.literal('boxes'), hover: zBox.nullable(), selected: zBox.nullable(), changed: z.array(zBox), closes: z.array(zBox), pressed: zBox.nullable() }),
  /** The assistant's shortcut (Ctrl+K / Cmd+K) was pressed inside the canvas, where the store's own search does not answer it. */
  message({ type: z.literal('assistant') }),
  /**
   * A text is typed over where it stands. `begin` asks for what is stored
   * (`text` command), and nothing is typed until the editor gives it; `full`
   * and `room` say that nothing more fits, and that it does again; `end` that
   * it is over, and `cancel` that it is and nothing was meant to change.
   * `panel`: this browser cannot take plain text alone there, so the setting
   * is opened in the panel instead.
   */
  message({ type: z.literal('editing'), ...text, state: z.enum(['begin', 'full', 'room', 'end', 'cancel', 'panel']) }),
  /** What was typed so far, at a pause and at the end: the editor judges it (`builderTextTaken`) and writes it. */
  message({ type: z.literal('edit'), ...text, value: z.string() }),
  /** Undo or redo was pressed inside the canvas, outside any field. */
  message({ type: z.literal('history'), step: z.enum(['undo', 'redo']) }),
  /** A private page's preview asked for something its samples do not answer (`app/private-preview/requests.ts`), and went on without it: the editor names it. */
  message({ type: z.literal('refused'), request: z.string().min(1).max(500) }),
])

export type BuilderCanvasCommand = z.infer<typeof ZodBuilderCanvasCommand>
export type BuilderCanvasEvent = z.infer<typeof ZodBuilderCanvasEvent>
export type BuilderCanvasBox = z.infer<typeof zBox>
/** A text as the editor gives it to be typed over. */
export type BuilderCanvasText = NonNullable<Extract<BuilderCanvasCommand, { type: 'text' }>['text']>
export type BuilderCanvasDocuments = z.infer<typeof ZodBuilderPreviewRequest>['documents']
