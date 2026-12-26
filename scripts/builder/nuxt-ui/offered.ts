import type { PropDecision } from './classify.ts'

/**
 * The components the builder offers as elements today, by their name in Nuxt
 * UI: what the table (`table.txt`) says of each is what a merchant sets. The
 * table's other elements and containers join with a stage of their own
 * (storefront #893 to #898); one more is one more entry here.
 */
export interface OfferedComponent {
  /** What it looks like and when to use it, for the AI tools that choose blocks by it. */
  purpose: string
  /** The settings without which it draws nothing; `always` for one that draws with none. Left out: any text, icon or picture it has. */
  needs?: readonly string[] | 'always'
  /** The settings it cannot be drawn without, every one of them, whatever else it has: a link's words and where it leads. */
  requires?: readonly string[]
  /** The only types it holds, when not every element. */
  only?: readonly string[]
  /** How many it holds at most. */
  max?: number
  /** The slot its own elements go in, when not the component's default one. */
  main?: string
  /** It places what it holds itself (a grid's cells): `cells`, or `list` where each is an item of a list. */
  holds?: 'cells' | 'list'
  /** It takes the whole width of its place; any other is as wide as what it says. */
  wide?: true
  /** Its title is a heading, whose level follows from its place in the page. */
  heading?: true
  /** Parts of its theme that nothing a page draws has, so a style on them would change nothing. */
  undrawn?: readonly string[]
  /** What one added from the library starts with beside its words (`presets` of the editor's labels): settings that are no text. */
  starts?: Readonly<Record<string, unknown>>
  /** The elements it arrives with, so there is something to fill in. */
  arrivesWith?: readonly string[]
  /** Settings that wait for a later stage. */
  later?: readonly string[]
  /** Settings the platform gives it, for what Nuxt UI takes in no prop a merchant could set. */
  own?: Readonly<Record<string, { decision: PropDecision, values?: readonly string[] }>>
}

const QUIET = ['icon', 'badge', 'avatar', 'kbd'] as const

export const OFFERED: Readonly<Record<string, OfferedComponent>> = {
  Alert: {
    purpose: 'A tinted notice with a bold title, a line of text and an icon, in a colour and style, for what shoppers should know, such as a delay or a closing date. Use it inside a section, not as a page banner.',
    needs: ['title', 'description'],
    // Its children, never a part of its own: the alerts stores have saved hold no part.
    main: 'actions',
    only: ['button'],
    max: 3,
    wide: true,
  },
  Avatar: {
    purpose: 'A small round picture of a person or a brand, or its initials or an icon when there is no picture, in a colour and size. Use it beside a name or a message.',
  },
  AvatarGroup: {
    purpose: 'Several avatars in a row that overlap, with how many more there are. Use it to show a team or the people behind something.',
    only: ['avatar'],
    holds: 'cells',
    arrivesWith: ['avatar', 'avatar', 'avatar'],
  },
  Badge: {
    purpose: 'A small pill with a short label and an optional icon, in a colour, style and size, that marks a status or a category such as New or Sale. Use it beside the part it describes.',
    needs: ['label', 'icon', 'trailingIcon', 'avatar'],
  },
  Button: {
    purpose: 'A button or link button with a label, an icon, a colour, size and variant, and one thing it does: it follows a link (to), or it adds a product to the cart or to the favourites, or copies the code of an offer (action). It is the part sections use for their calls to action, one for each button a section has, such as a hero banner\'s primary and secondary button.',
    starts: { to: { route: '/products' } },
  },
  Card: {
    purpose: 'A framed box with a title, a line of text and elements under them, and a foot for elements of its own, such as a button. Use it to keep together what belongs together, several side by side in a page_grid.',
    wide: true,
    heading: true,
    arrivesWith: ['text'],
  },
  ChatMessage: {
    purpose: 'One message of a conversation, on the left or the right, with an icon or a picture of who wrote it. Use a few in order to show a question a customer asked and the answer.',
    main: 'actions',
    needs: ['parts'],
    undrawn: ['header', 'files', 'content'],
    wide: true,
  },
  ChatShimmer: {
    purpose: 'A short line of text with a light that passes over it. Use it once on a page, for a word that something is happening now.',
  },
  Chip: {
    purpose: 'A small dot or number on the corner of the one element it holds, such as an avatar or an icon. Use it to mark that element as new or available.',
    only: [...QUIET, 'button'],
    max: 1,
    needs: [],
    holds: 'cells',
    arrivesWith: ['avatar'],
  },
  Container: {
    purpose: 'An invisible box as wide as the store\'s pages, with the elements inside it one after the other. Use it to space or colour a group of elements together.',
    wide: true,
    arrivesWith: ['text'],
  },
  Empty: {
    purpose: 'A centred icon, title and text with buttons under them, for a place that has nothing to show yet, such as offers that are coming. Use it alone in its section.',
    main: 'actions',
    needs: ['title', 'description', 'icon', 'avatar'],
    wide: true,
    heading: true,
  },
  FieldGroup: {
    purpose: 'Buttons joined edge to edge into one, in a row or a column. Use it for two or three choices of the same weight.',
    only: ['button'],
    holds: 'cells',
    arrivesWith: ['button', 'button'],
  },
  Icon: {
    purpose: 'One icon on its own, at a size of your choice. Use it as decoration beside a text: it says nothing to a screen reader.',
    needs: ['name'],
    starts: { name: 'i-heroicons-sparkles', size: 32 },
  },
  Kbd: {
    purpose: 'A key of the keyboard, or a short code, drawn as a small key. Use it inside instructions.',
  },
  Link: {
    purpose: 'A text that leads to a page, a product or another site, with small elements after its words if you want them. Use it for a quiet link; a button is for the main step.',
    only: QUIET,
    requires: ['label', 'to'],
    own: {
      label: { decision: { as: 'text', max: 200 } },
    },
    starts: { to: { route: '/products' } },
  },
  PageColumns: {
    purpose: 'Columns that fill from top to bottom with elements of different heights, like a noticeboard. Use it for cards or pictures that need not line up.',
    holds: 'cells',
    wide: true,
    own: { columns: { decision: { as: 'number', min: 1, max: 4 } } },
    arrivesWith: ['card', 'card', 'card'],
  },
  PageGrid: {
    purpose: 'A grid of equal columns, one on a phone and up to four on a desk, a cell for each element. Use it to put cards, pictures or numbers side by side.',
    holds: 'cells',
    wide: true,
    own: { columns: { decision: { as: 'number', min: 1, max: 4 } } },
    arrivesWith: ['card', 'card', 'card'],
  },
  PageList: {
    purpose: 'A list of elements one under the other, with a line between them if you want it. Use it for people, links or short notices of the same kind.',
    holds: 'list',
    wide: true,
    starts: { divide: true },
    arrivesWith: ['user', 'user', 'user'],
  },
  PageLogos: {
    purpose: 'A title with a row of logos under it. Use it for the brands a store sells or works with.',
    // With the marquee (#893): Nuxt UI's repeats what it holds without hiding the copies from a screen reader.
    later: ['marquee'],
    needs: ['items'],
    wide: true,
    heading: true,
  },
  Separator: {
    purpose: 'A thin line, solid, dashed or dotted, in a colour and thickness, with an optional label or icon in it, that divides parts inside a section; a vertical one stands between two small elements of a row, as tall as they are. For a rule between two sections, use the divider.',
    needs: 'always',
  },
  User: {
    purpose: 'A picture with a name and a line of text beside it, and, when it has a name, a link over all of it if you want one. Use it to introduce a person of the store.',
    needs: ['name', 'description', 'avatar'],
  },
  ColorModeAvatar: {
    purpose: 'An avatar with one picture for the light pages and another for the dark ones; with only one, that one is on both. Use it for a logo that would not show on one of them.',
    needs: ['light', 'dark'],
  },
  ColorModeImage: {
    purpose: 'A picture with one version for the light pages and another for the dark ones; with only one, that one is on both. Use it for a drawing or a logo that would not show on one of them.',
    needs: ['light', 'dark'],
  },
}

/** A small object a component takes, as the settings a merchant sets of it, together. One the table names and this does not joins with the first element that takes it. */
export const GROUPS: Readonly<Record<string, Readonly<Record<string, PropDecision>>>> = {
  avatar: { src: { as: 'media' }, alt: { as: 'text', max: 100 }, icon: { as: 'icon' }, text: { as: 'text', max: 10 } },
}

/** The order a merchant reads the values of a choice in; any other comes after, by name. */
export const VALUE_ORDER = [
  'primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral',
  'solid', 'outline', 'soft', 'subtle', 'ghost', 'link', 'naked', 'none',
  '3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl',
  'horizontal', 'vertical', 'top', 'right', 'bottom', 'left', 'start', 'center', 'end', 'dashed', 'dotted', 'double',
] as const
