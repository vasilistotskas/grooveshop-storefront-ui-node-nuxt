/** What a component draws for a setting left out, in the setting's own type. */
export type UiDrawnValue = string | number | boolean

/** A setting as `elements.json` writes it: its kind, then what the kind needs. */
export type UiSettingData
  = | ['text', max: number]
    | ['number' | 'decimal', min: number, max: number]
    | ['icon' | 'boolean' | 'link' | 'media' | 'newTab' | 'paidLink' | 'date' | 'time']
    | ['choice', ...values: string[]]
    | ['group', of: string]

/** An item of a component's list (a logo of a row of logos), a block of its own under the component's. */
export interface UiItemData {
  /** The prop of the component that takes the items. */
  prop: string
  purpose: string
  settings: Record<string, UiSettingData>
  /** As an element's. */
  drawn: Record<string, UiDrawnValue>
  /** As an element's. */
  needs: string[] | 'always'
  requires?: string[]
  /** The slot of the component its own elements go in, for an item that holds any. */
  main?: string
  /** As an element's. */
  only?: string[]
  max?: number
  upfront?: string[]
  /** The prop of an item that takes items of its own kind (a tree's). */
  inner?: string
  /** How many of them the element has a place for. */
  most?: number
}

/** One Nuxt UI component as an element of the builder, written by `scripts/builder/nuxt-ui/generate.ts`. */
export interface UiElementData {
  component: string
  folder?: string
  purpose: string
  settings: Record<string, UiSettingData>
  /** What the component draws for each of its settings left out, where it says, in the setting's own type. A change of it is a step of an upgrade. */
  drawn: Record<string, UiDrawnValue>
  /** The parts of the component a style can be set on (its theme's slots). */
  parts: string[]
  /** The settings without which it draws nothing, or `always`. */
  needs: string[] | 'always'
  /** The settings it cannot be drawn without, every one of them. */
  requires?: string[]
  /** The slot its own children go in. */
  main?: string
  /** Its other slots that take elements, each a static part of the block: the part's name to the component's slot. */
  slots?: Record<string, string>
  /** The only types its children may be, when not every element. */
  only?: string[]
  /** How many children it takes at most. */
  max?: number
  holds?: 'cells' | 'list' | 'copies' | 'slides'
  wide?: true
  /** Its button, a static part of the block (`trigger`), opens it: over the page, or where it stands. */
  opens?: 'window' | 'place'
  heading?: true
  /** Settings its form shows before "More settings", beside the ones every form does. */
  upfront?: string[]
  /** What one added from the library starts with, beside its words. */
  starts?: Record<string, unknown>
  /** The elements one added from the library arrives with. */
  arrivesWith?: string[]
  /** Ready kinds of it, by name, with the settings that make each one. */
  presets?: Record<string, Record<string, unknown>>
  /** A field of a form: it stands in one alone, and the form draws it. */
  field?: true
  items?: Record<string, UiItemData>
}
