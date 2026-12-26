import type { PropDecision } from './classify.ts'

/**
 * The components the builder offers as elements today, by their name in Nuxt
 * UI: what the table (`table.txt`) says of each is what a merchant sets. The
 * table's other elements and containers join with a stage of their own
 * (storefront #893 to #898); one more is one more entry here.
 */
/** What one item of a component's list is (a tab, a step), beside the settings the table gives it. */
export interface OfferedItem {
  /** As a component's: what it is, for the AI tools. */
  purpose: string
  /** As a component's; left out, any text, icon or picture it has. */
  needs?: OfferedComponent['needs']
  requires?: OfferedComponent['requires']
  /** The slot of the component in which an item's own elements stand; left out, it holds none. */
  main?: string
  /** As a component's. */
  only?: OfferedComponent['only']
  max?: number
  own?: OfferedComponent['own']
  upfront?: OfferedComponent['upfront']
  /** How many of them the element has a place for: a row's texts and a point's numbers are that many. */
  most?: number
}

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
  /** It places what it holds itself (a grid's cells): `cells`, `list` where each is an item of a list, `slides`, or `copies` where it draws them again and again. */
  holds?: 'cells' | 'list' | 'copies' | 'slides'
  /** It takes the whole width of its place; any other is as wide as what it says. */
  wide?: true
  /** It has a button of its own (the part `trigger`), which opens it: over the page (`window`), which a button anywhere on the page can open too, or where it stands (`place`). */
  opens?: 'window' | 'place'
  /** Its title is a heading, whose level follows from its place in the page. */
  heading?: true
  /** Parts of its theme that nothing a page draws has, or whose ground is the component's to choose, since what is written on it reads on no other. */
  undrawn?: readonly string[]
  /** Settings its form shows before "More settings", though the same name is folded there on others (`blocks.ts: FIRST`). */
  upfront?: readonly string[]
  /** What one added from the library starts with beside its words (`presets` of the editor's labels): settings that are no text. Nothing a shopper would take for the store's own word: no number, no name. */
  starts?: Readonly<Record<string, unknown>>
  /** The elements it arrives with, so there is something to fill in. */
  arrivesWith?: readonly string[]
  /** The items of its list, by their block type. */
  items?: Readonly<Record<string, OfferedItem>>
  /** Its choices hold the value it draws when one is left out, as the ones stores have in saved pages do. Never on a new one. */
  offersDefaults?: true
  /** Ready kinds of it, each a card of its own in the library (`presetNames` of the editor's labels), with the settings that make it one. */
  presets?: Readonly<Record<string, Readonly<Record<string, unknown>>>>
  /** Settings the platform gives it, for what Nuxt UI takes in no prop a merchant could set. */
  own?: Readonly<Record<string, { decision: PropDecision, values?: readonly string[] }>>
}

/** How many texts a row of a table has, and how many numbers a point of a chart: a column and a series each. */
const PLACES = { cells: 8, values: 6 } as const

/** What a form's field is told of itself where Nuxt UI leaves it to `UFormField`, and how much of the form's width it takes on a desk. */
const LABEL = { label: { decision: { as: 'text', max: 200 } } } as const
const FIELD = { ...LABEL, description: { decision: { as: 'text', max: 500 } } } as const
const HALF = { width: { decision: { as: 'choice' }, values: ['half'] } } as const
/** Where what a button opens stands: under it and in its middle, left out. */
const PLACED: OfferedComponent['own'] = {
  side: { decision: { as: 'choice' }, values: ['top', 'right', 'left'] },
  align: { decision: { as: 'choice' }, values: ['start', 'end'] },
}

const QUIET = ['icon', 'badge', 'avatar', 'kbd'] as const

export const OFFERED: Readonly<Record<string, OfferedComponent>> = {
  Alert: {
    purpose: 'A tinted notice with a bold title, a line of text and an icon, in a colour and style, for what shoppers should know, such as a delay or a closing date. Use it inside a section, not as a page banner.',
    offersDefaults: true,
    needs: ['title', 'description'],
    // Its children, never a part of its own: the alerts stores have saved hold no part.
    main: 'actions',
    only: ['button'],
    max: 3,
    wide: true,
  },
  Avatar: {
    purpose: 'A small round picture of a person or a brand, or its initials or an icon when there is no picture, in a colour and size. Use it beside a name or a message.',
    offersDefaults: true,
  },
  AvatarGroup: {
    purpose: 'Several avatars in a row that overlap, with how many more there are. Use it to show a team or the people behind something.',
    offersDefaults: true,
    only: ['avatar'],
    holds: 'cells',
    arrivesWith: ['avatar', 'avatar', 'avatar'],
  },
  Badge: {
    purpose: 'A small pill with a short label and an optional icon, in a colour, style and size, that marks a status or a category such as New or Sale. Use it beside the part it describes.',
    offersDefaults: true,
    needs: ['label', 'icon', 'trailingIcon', 'avatar'],
  },
  Button: {
    purpose: 'A button or link button with a label, an icon, a colour, size and variant, and one thing it does: it follows a link (to), or it adds a product to the cart or to the favourites, copies the code of an offer, or opens a window (modal) or a panel (slideover) of the same page by its node id (action). It is the part sections use for their calls to action, one for each button a section has, such as a hero banner\'s primary and secondary button.',
    offersDefaults: true,
    starts: { to: { route: '/products' } },
  },
  Card: {
    purpose: 'A framed box with a title, a line of text and elements under them, and a foot for elements of its own, such as a button. Use it to keep together what belongs together, several side by side in a page_grid.',
    offersDefaults: true,
    wide: true,
    heading: true,
    arrivesWith: ['text'],
  },
  ChatMessage: {
    purpose: 'One message of a conversation, on the left or the right, with an icon or a picture of who wrote it. Use a few in order to show a question a customer asked and the answer.',
    offersDefaults: true,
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
    offersDefaults: true,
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
    offersDefaults: true,
    main: 'actions',
    needs: ['title', 'description', 'icon', 'avatar'],
    wide: true,
    heading: true,
  },
  FieldGroup: {
    purpose: 'Buttons joined edge to edge into one, in a row or a column. Use it for two or three choices of the same weight.',
    offersDefaults: true,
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
    offersDefaults: true,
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
    items: {
      page_logo: { purpose: 'One logo of a row of logos, in the order it is given.', needs: ['src', 'icon'] },
    },
    wide: true,
    heading: true,
  },
  PageSection: {
    purpose: 'Words on one side, with a small line over the title, a title, a text and buttons, and any elements on the other: a table, tabs, a carousel, pictures. On a phone they stand one under the other. Use it to explain something beside what shows it; for one picture beside a text, the media_text section is simpler.',
    main: 'default',
    needs: ['title', 'description', 'headline'],
    undrawn: ['features', 'footer', 'links'],
    upfront: ['reverse'],
    wide: true,
    heading: true,
    arrivesWith: ['image'],
  },
  PageFeature: {
    purpose: 'An icon with a title and a line of text beside or under it, and a link over all of it if you want one. Use a few in a grid, in a card or beside a picture, for what the store offers.',
    requires: ['title'],
    needs: ['title'],
    wide: true,
    heading: true,
  },
  PricingPlans: {
    purpose: 'The packages of a service side by side, each with a name, a price in words, what it includes and a button. Use it for repairs, lessons, rentals or subscriptions; never for products, whose price, reduction and price per unit are the product\'s own.',
    items: {
      pricing_plan: { purpose: 'One package of a service: its name, its price as it should be read, what it includes with one point on each line, and a button. Never an earlier price or a reduction.', requires: ['title'], needs: ['price', 'description', 'features'], main: 'button', only: ['button'], max: 2, upfront: ['badge'] },
    },
    max: 6,
    wide: true,
    arrivesWith: ['pricing_plan', 'pricing_plan', 'pricing_plan'],
  },
  Separator: {
    purpose: 'A thin line, solid, dashed or dotted, in a colour and thickness, with an optional label or icon in it, that divides parts inside a section; a vertical one stands between two small elements of a row, as tall as they are. For a rule between two sections, use the divider.',
    offersDefaults: true,
    needs: 'always',
  },
  User: {
    purpose: 'A picture with a name and a line of text beside it, and, when it has a name, a link over all of it if you want one. Use it to introduce a person of the store.',
    offersDefaults: true,
    needs: ['name', 'description', 'avatar'],
  },
  ColorModeAvatar: {
    purpose: 'An avatar with one picture for the light pages and another for the dark ones; with only one, that one is on both. Use it for a logo that would not show on one of them.',
    offersDefaults: true,
    needs: ['light', 'dark'],
  },
  ColorModeImage: {
    purpose: 'A picture with one version for the light pages and another for the dark ones; with only one, that one is on both. Use it for a drawing or a logo that would not show on one of them.',
    needs: ['light', 'dark'],
  },
  Accordion: {
    purpose: 'Titles one under the other that open to show what is under each: a text and any elements. Use it for questions, care instructions or details that not every shopper needs to read.',
    items: {
      accordion_item: { purpose: 'One title of an accordion, with the text and the elements it opens to.', requires: ['label'], needs: ['content'], main: 'body' },
    },
    wide: true,
  },
  Carousel: {
    purpose: 'Elements side by side, a few in sight and the rest a press or a swipe away, with arrows, dots or a movement of its own. Use it for pictures or cards there is no room for together; what every shopper must see does not belong in it.',
    needs: [],
    holds: 'slides',
    wide: true,
    own: {
      label: { decision: { as: 'text', max: 200 } },
      columns: { decision: { as: 'number', min: 1, max: 4 } },
    },
    undrawn: ['arrows', 'dot'],
    arrivesWith: ['card', 'card', 'card'],
  },
  Chart: {
    purpose: 'Numbers drawn as lines, bars, filled areas or a ring, with the same numbers as a table under it. Use it to show how something changed or how a whole is shared out; for one or two numbers, write them.',
    items: {
      chart_series: { purpose: 'One line, one colour of bars, or the ring of a chart: its name and colour. The first takes the first number of every point, the second the second.', requires: ['label'], needs: ['label'], most: PLACES.values },
      chart_point: { purpose: 'One point of a chart, such as a month: its name, and a number for each series in their order.', requires: ['label'], needs: ['values'] },
    },
    undrawn: ['center'],
    wide: true,
    arrivesWith: ['chart_series', 'chart_point', 'chart_point', 'chart_point'],
    // Fifty points beside its series.
    max: 50 + PLACES.values,
  },
  Marquee: {
    purpose: 'A row of small elements that moves by itself without an end, which a visitor can stop. Use it for logos, badges or a few words; not for what a shopper has to read or press.',
    only: [...QUIET, 'button', 'chip', 'color_mode_avatar', 'color_mode_image', 'image', 'link', 'user'],
    holds: 'copies',
    wide: true,
    arrivesWith: ['badge', 'badge', 'badge'],
  },
  Progress: {
    purpose: 'A bar filled up to a percentage, with its name and the number over it. Use it for how far along something is, such as a collection of donations.',
    needs: ['label'],
    requires: ['label', 'modelValue'],
    own: { label: { decision: { as: 'text', max: 200 } } },
    undrawn: ['status', 'step', 'steps'],
    wide: true,
  },
  ProgressGroup: {
    purpose: 'One bar shared out in colours, with a line under it for each part: its name and its share. Use it for what something is made of, such as the materials of a fabric.',
    items: {
      progress_group_item: { purpose: 'One part of a shared bar: its name, its size and its colour.', requires: ['label', 'value'], needs: ['label'] },
    },
    wide: true,
  },
  Stepper: {
    purpose: 'Numbered steps in a row on a desk and one under the other on a phone, each with a title and a line of text; a step may hold more, which shows when it is pressed. Use it for how something is done, such as how to order or to return.',
    items: {
      stepper_item: { purpose: 'One step of a stepper: its title, a line under it, an icon in place of its number, and what it shows when it is pressed.', requires: ['title'], needs: ['title'], main: 'content' },
    },
    undrawn: ['indicator'],
    wide: true,
    arrivesWith: ['stepper_item', 'stepper_item', 'stepper_item'],
  },
  Table: {
    purpose: 'A table with a title, named columns and rows of short texts, which scrolls sideways in its own place on a phone. Use it for sizes, measurements or shipping costs.',
    items: {
      table_column: { purpose: 'One column of a table: its name, and on which side its texts stand. The first takes the first text of every row, the second the second.', requires: ['label'], needs: ['label'], most: PLACES.cells },
      table_row: { purpose: 'One row of a table: a text for each column, in their order.', needs: ['cells'] },
    },
    undrawn: ['empty', 'loading', 'tfoot'],
    wide: true,
    // Fifty rows beside its columns.
    max: 50 + PLACES.cells,
  },
  Tabs: {
    purpose: 'A row of tabs with one panel under it, which shows the text and the elements of the tab that is pressed. Use it for two to five things a shopper chooses between, such as sizes, materials or shipping.',
    items: {
      tabs_item: { purpose: 'One tab: its name, with an icon or a small label beside it if you want one, and the text and the elements of its panel.', requires: ['label'], needs: ['content'], main: 'content' },
    },
    undrawn: ['indicator'],
    wide: true,
  },
  Tree: {
    purpose: 'A list of names that open to more names under them, each level a step further in; one that holds no others can lead to a page. Use it for how things belong under each other, such as the parts of a guide.',
    items: {
      tree_item: { purpose: 'One name of a tree, with an icon. It holds other names, or it leads to a page.', requires: ['label'], needs: ['label'], own: { to: { decision: { as: 'link' } } } },
    },
    own: { label: { decision: { as: 'text', max: 200 } } },
    wide: true,
  },
  Timeline: {
    purpose: 'Moments one after the other along a line, each with a date, a title, a text and any elements. Use it for how something goes on in time, such as the days of a delivery or the years of a store.',
    items: {
      timeline_item: { purpose: 'One moment of a timeline: its date, title and text, an icon or a picture on the line, and any elements under them.', needs: ['date', 'title', 'description'], main: 'description' },
    },
    wide: true,
    arrivesWith: ['timeline_item', 'timeline_item', 'timeline_item'],
  },
  Modal: {
    purpose: 'A window that opens over the middle of the page, or over all of it, at the press of a button: a title, a line of text and any elements, with a foot for buttons. Its own button is its part trigger, whose link does nothing; a button anywhere on the page opens it too, with the action openWindow. Use it for what a few shoppers want to see without leaving the page, such as a size guide; search engines do not read it, so what everyone needs belongs on the page.',
    opens: 'window',
    needs: ['description'],
    requires: ['title'],
    main: 'body',
    undrawn: ['wrapper', 'close', 'overlay'],
    arrivesWith: ['text'],
  },
  Slideover: {
    purpose: 'A panel that slides in from a side of the screen at the press of a button: a title, a line of text and any elements, with a foot for buttons. Its own button is its part trigger, whose link does nothing; a button anywhere on the page opens it too, with the action openWindow. Use it for longer information read beside the page, such as delivery terms; search engines do not read it.',
    opens: 'window',
    needs: ['description'],
    requires: ['title'],
    main: 'body',
    undrawn: ['wrapper', 'close', 'overlay'],
    arrivesWith: ['text'],
  },
  Popover: {
    purpose: 'A small box that opens beside its button at a press, with a short text or a few small elements. Its button is its part trigger, whose link does nothing. Use it to explain a word or a price where it stands, such as what a guarantee covers.',
    opens: 'place',
    needs: [],
    main: 'content',
    own: PLACED,
    undrawn: ['arrow'],
    arrivesWith: ['text'],
  },
  DropdownMenu: {
    purpose: 'A button that opens a short menu of links. Its button is its part trigger, whose link does nothing. Use it for a few pages of one kind, such as the guides of a store; for two or three links, show them.',
    opens: 'place',
    own: PLACED,
    items: {
      dropdown_menu_item: { purpose: 'One link of a menu: its words, where it leads, and an icon and a line under it if you want them.', needs: ['label'], requires: ['label', 'to'] },
    },
    undrawn: ['arrow', 'input', 'empty', 'label', 'separator', 'group', 'viewport', 'itemTrailing', 'itemTrailingIcon', 'itemTrailingKbds', 'itemWrapper', 'itemLabelExternalIcon'],
  },
  Collapsible: {
    purpose: 'A button that shows more under it and hides it again: any elements. Its button is its part trigger, whose link does nothing. Use it for the rest of a long text; search engines read it closed too. For several titles, use an accordion.',
    opens: 'place',
    needs: [],
    main: 'content',
    wide: true,
    arrivesWith: ['text'],
  },
  // The fields of a form, which stand in one alone.
  Input: {
    purpose: 'A field of a form for one line: a name, an email, a phone number, a web address or any short text. Its type decides the keyboard of a phone and what it takes.',
    requires: ['label'],
    own: { ...FIELD, ...HALF },
    presets: {
      name: { autocomplete: 'name', required: true },
      email: { type: 'email', required: true },
      phone: { type: 'tel' },
      address: { autocomplete: 'address-line1' },
    },
  },
  Textarea: {
    purpose: 'A field of a form for a longer text of several lines, such as a message or what a visitor needs.',
    requires: ['label'],
    own: FIELD,
  },
  RadioGroup: {
    purpose: 'A question of a form with one answer out of a few, all of them in sight. For more than about six, use a select.',
    items: {
      radio_group_item: { purpose: 'One answer a question of a form offers, with a line under it if you want one.', requires: ['label'], needs: ['label'] },
    },
    requires: ['label'],
    own: FIELD,
  },
  Select: {
    purpose: 'A question of a form with one answer out of many, in a list that opens. For a few, use a radio_group, which shows them.',
    items: {
      select_item: { purpose: 'One answer of a list that opens in a form.', requires: ['label'], needs: ['label'] },
    },
    requires: ['label'],
    own: { ...FIELD, ...HALF },
  },
  CheckboxGroup: {
    purpose: 'A question of a form with several answers, all of them in sight, each ticked by itself.',
    items: {
      checkbox_group_item: { purpose: 'One answer of a question of a form that takes several, with a line under it if you want one.', requires: ['label'], needs: ['label'] },
    },
    requires: ['label'],
    own: FIELD,
  },
  Checkbox: {
    purpose: 'One box of a form a visitor may tick, for a yes or no; required, it must be ticked to send, such as for terms. It starts unticked. A tick is an answer the store keeps and signs nobody up to a newsletter: newsletter_signup does.',
    requires: ['label'],
  },
  InputNumber: {
    purpose: 'A field of a form for a number, such as how many people or pieces, with buttons for one more and one less.',
    requires: ['label'],
    own: { ...FIELD, ...HALF },
  },
  InputDate: {
    purpose: 'A field of a form for a day, which opens the calendar of the visitor\'s own device; it can take only days from today on, for a booking.',
    requires: ['label'],
    own: { ...FIELD, ...HALF, fromToday: { decision: { as: 'boolean' } } },
  },
  InputTime: {
    purpose: 'A field of a form for a time of the day, in hours and minutes.',
    requires: ['label'],
    own: { ...FIELD, ...HALF },
  },
  InputRating: {
    purpose: 'A question of a form answered with stars, from one to five or as many as you set.',
    requires: ['label'],
    own: FIELD,
  },
}

/** A small object a component takes, as the settings a merchant sets of it, together. One the table names and this does not joins with the first element that takes it. */
export const GROUPS: Readonly<Record<string, Readonly<Record<string, PropDecision>>>> = {
  // The words of a row, column by column: named places and no list, so each is translated by itself.
  cells: Object.fromEntries(Array.from({ length: PLACES.cells }, (_, at) => [`c${at + 1}`, { as: 'text', max: 500 } as const])),
  // The numbers of a point, series by series.
  values: Object.fromEntries(Array.from({ length: PLACES.values }, (_, at) => [`v${at + 1}`, { as: 'number', min: -1_000_000_000, max: 1_000_000_000, decimal: true } as const])),
  avatar: { src: { as: 'media' }, alt: { as: 'text', max: 100 }, icon: { as: 'icon' }, text: { as: 'text', max: 10 } },
}

/** The order a merchant reads the values of a choice in; any other comes after, by name. */
export const VALUE_ORDER = [
  'primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral',
  'solid', 'outline', 'soft', 'subtle', 'ghost', 'link', 'naked', 'none',
  '3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl',
  'horizontal', 'vertical', 'top', 'right', 'bottom', 'left', 'start', 'center', 'end', 'dashed', 'dotted', 'double',
] as const
