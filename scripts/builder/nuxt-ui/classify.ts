import type { NuxtUiComponentFacts, NuxtUiPropFacts } from './read.ts'

/**
 * What each component of Nuxt UI is to the page builder, and what each of its
 * props, slots and events becomes. The decisions are here, the facts in
 * `read.ts`: the generator refuses a component, a prop, a slot or an event no
 * decision covers, so a Nuxt UI upgrade that brings one stops until it has one.
 */

export type ComponentClass
  = | 'element' // drawn from its own settings and items
    | 'container' // holds other elements
    | 'field' // a field of a form
    | 'working' // fed by the store's own data
    | 'out' // not for a page, with its reason

export interface ComponentDecision {
  class: ComponentClass
  /** For `out`: why. For `working`: the store's data that feeds it. */
  note?: string
}

const DASHBOARD = 'part of an app\'s dashboard shell (fixed panes that share one state): the editor\'s own, a store\'s page has no such shell'
const WRITING = 'an authoring tool whose result is HTML: a shopper writes plain text (`textarea`), and the store\'s staff write in the editor'
const AI_STATE = 'draws the live state of an AI answer: the store\'s assistant (`chat_palette`) draws it'
const INTERNAL = 'a part another component draws, not exported for use'
export const CHROME = 'only in the store\'s header and footer, once on every page'
const ROOT = 'once per app, at its root'
/** The fields of a form that ask what one that is offered asks already. */
const YES_OR_NO = 'a yes or no, as `checkbox`, which says by its words what is agreed to'
const ONE_OF = 'one or several of a list, as `select`, `radio_group` and `checkbox_group`'

export const COMPONENTS: Readonly<Record<string, ComponentDecision>> = {
  // Elements
  Alert: { class: 'element' }, Avatar: { class: 'element' }, Badge: { class: 'element' }, Banner: { class: 'element' }, Button: { class: 'element' },
  Chart: { class: 'element' }, ChatMessage: { class: 'element' }, ChatShimmer: { class: 'element' }, Icon: { class: 'element' }, Kbd: { class: 'element' }, Link: { class: 'element' },
  PageLogos: { class: 'element' },
  Progress: { class: 'element' }, ProgressGroup: { class: 'element' }, Separator: { class: 'element' },
  Table: { class: 'element' }, Timeline: { class: 'element' }, Tree: { class: 'element' }, User: { class: 'element' },
  ColorModeImage: { class: 'element' }, ColorModeAvatar: { class: 'element' },
  // Containers
  Accordion: { class: 'container' }, AvatarGroup: { class: 'container' }, Card: { class: 'container' }, Carousel: { class: 'container' },
  Chip: { class: 'container' }, Collapsible: { class: 'container' }, Container: { class: 'container' }, DropdownMenu: { class: 'container' },
  Empty: { class: 'container' }, FieldGroup: { class: 'container' }, Marquee: { class: 'container' }, Modal: { class: 'container' },
  PageColumns: { class: 'container' }, PageFeature: { class: 'container' }, PageGrid: { class: 'container' },
  PageList: { class: 'container' }, PageSection: { class: 'container' }, Popover: { class: 'container' }, PricingPlan: { class: 'container' }, PricingPlans: { class: 'container' }, ScrollArea: { class: 'container' }, Slideover: { class: 'container' },
  Splitter: { class: 'container' }, Stepper: { class: 'container' }, Tabs: { class: 'container' }, Header: { class: 'container', note: CHROME }, Footer: { class: 'container', note: CHROME },
  Form: { class: 'container', note: 'the platform\'s own block `form`: what it asks, why and what it says at the end is no property of the component' },
  // Parts of a page the builder has already, or a shop's page has no use for: a second one beside the first would only ask an owner which to take
  PageHero: { class: 'out', note: 'the top of a page is `hero_banner`, `hero_showcase` or `hero_carousel`' },
  PageCTA: { class: 'out', note: '`cta_banner` is it, and in a free section a `card` with buttons' },
  PageCard: { class: 'out', note: '`card` is it, with a `page_feature` in it for an icon; `features_grid` has cards that are links' },
  PageHeader: { class: 'out', note: 'a free section has a title, a line over it and a line under it of its own' },
  PageBody: { class: 'out', note: 'the space of a page\'s main part: `container` holds elements together' },
  PageLinks: { class: 'out', note: 'a `page_list` of `link` is it' },
  Page: { class: 'out', note: 'the frame of a documentation site, with a menu at each side: `page_section` and `page_grid` stand things side by side' },
  PageAside: { class: 'out', note: 'hidden on a phone, so what a store puts there would be missing for most of its shoppers' },
  PricingTable: { class: 'out', note: 'the plans of `pricing_plans` typed a second time, until one of the two prices is wrong: a `table` compares what each plan has' },
  ChangelogVersion: { class: 'out', note: 'news is the store\'s blog, and `timeline` says what happened when' },
  ChangelogVersions: { class: 'out', note: 'news is the store\'s blog, and `timeline` says what happened when' },
  // Fields of a form
  Checkbox: { class: 'field' }, CheckboxGroup: { class: 'field' }, Input: { class: 'field' }, InputDate: { class: 'field' }, InputNumber: { class: 'field' }, InputRating: { class: 'field' }, InputTime: { class: 'field' }, RadioGroup: { class: 'field' },
  Select: { class: 'field' }, Textarea: { class: 'field' },
  Calendar: { class: 'out', note: 'a day, as `input_date`, which opens the phone\'s own calendar' },
  ColorPicker: { class: 'out', note: 'a shopper names a colour or picks one of those there are (`radio_group`)' },
  FileUpload: { class: 'out', note: 'an answer takes no files: Django has nowhere to keep and scan one yet' },
  FormField: { class: 'out', note: 'drawn around every field of a form, which has its settings' },
  InputMenu: { class: 'out', note: ONE_OF },
  InputTags: { class: 'out', note: 'a list to be typed with a key between its words, which a shopper is not told: `textarea` takes it' },
  Listbox: { class: 'out', note: ONE_OF },
  PinInput: { class: 'out', note: 'for a code the store has sent, and a form sends none' },
  SelectMenu: { class: 'out', note: ONE_OF },
  Slider: { class: 'out', note: 'it stands somewhere before it is touched, so it answers for the visitor: `input_number` starts empty' },
  Switch: { class: 'out', note: YES_OR_NO },
  Toggle: { class: 'out', note: YES_OR_NO },
  ToggleGroup: { class: 'out', note: ONE_OF },
  // Working parts
  AuthForm: { class: 'working', note: 'the store\'s sign-in' },
  BlogPost: { class: 'working', note: 'one blog post' },
  BlogPosts: { class: 'working', note: 'a list of blog posts' },
  Breadcrumb: { class: 'working', note: 'the page\'s place in the store' },
  ChatPalette: { class: 'working', note: 'the store\'s assistant' },
  ColorModeButton: { class: 'working', note: 'the visitor\'s light or dark mode' },
  ColorModeSelect: { class: 'working', note: 'the visitor\'s light or dark mode' },
  ColorModeSwitch: { class: 'working', note: 'the visitor\'s light or dark mode' },
  CommandPalette: { class: 'working', note: 'the store\'s search' },
  ContentNavigation: { class: 'working', note: 'the category tree' },
  ContentSurround: { class: 'working', note: 'the previous and next post' },
  ContentToc: { class: 'working', note: 'the headings of the page' },
  Error: { class: 'working', note: 'the error the visitor met (the "not found" page)' },
  FooterColumns: { class: 'working', note: 'the footer menu' },
  LocaleSelect: { class: 'working', note: 'the languages the store serves' },
  NavigationMenu: { class: 'working', note: 'a menu of the store' },
  PageAnchors: { class: 'working', note: 'the sections of the page' },
  Pagination: { class: 'working', note: 'the list it stands under' },
  // Not for a page
  App: { class: 'out', note: ROOT },
  OverlayProvider: { class: 'out', note: ROOT },
  Toaster: { class: 'out', note: ROOT },
  Toast: { class: 'out', note: 'appears after something happens, never placed: an action shows one' },
  Theme: { class: 'out', note: 'draws nothing: the look settings do its work' },
  Main: { class: 'out', note: 'the page\'s one main landmark, drawn by the layout' },
  Skeleton: { class: 'out', note: 'a stand-in while something loads: each element draws its own' },
  Sidebar: { class: 'out', note: 'fixed to the window\'s edge over the store\'s header: `slideover` does it inside a page' },
  ContextMenu: { class: 'out', note: 'opens with a right click, which nobody looks for and a phone does not have: `dropdown_menu` has a button' },
  Drawer: { class: 'out', note: 'to a store it is a `slideover` that comes from the bottom: it differs by a drag of the finger, and brings a library for it' },
  Tooltip: { class: 'out', note: 'opens under the mouse, so nobody reads it on a phone: `popover` says the same at a press' },
  LinkBase: { class: 'out', note: INTERNAL },
  ContextMenuContent: { class: 'out', note: INTERNAL },
  DropdownMenuContent: { class: 'out', note: INTERNAL },
  ContentSearch: { class: 'out', note: 'searches a documentation site\'s files: `command_palette` searches the store' },
  ContentSearchButton: { class: 'out', note: 'opens `ContentSearch`' },
  ChatMessages: { class: 'out', note: AI_STATE },
  ChatPrompt: { class: 'out', note: AI_STATE },
  ChatPromptSubmit: { class: 'out', note: AI_STATE },
  ChatReasoning: { class: 'out', note: AI_STATE },
  ChatTool: { class: 'out', note: AI_STATE },
  ChatAttachment: { class: 'out', note: AI_STATE },
  ...Object.fromEntries(['Group', 'Navbar', 'Panel', 'ResizeHandle', 'Search', 'SearchButton', 'Sidebar', 'SidebarCollapse', 'SidebarToggle', 'Toolbar']
    .map(name => [`Dashboard${name}`, { class: 'out', note: DASHBOARD } as const])),
  ...Object.fromEntries(['', 'DragHandle', 'EmojiMenu', 'MentionMenu', 'SuggestionMenu', 'Toolbar']
    .map(name => [`Editor${name}`, { class: 'out', note: WRITING } as const])),
}

const TAG = 'a tag of written text: rich text draws its own'
const DOCUMENTATION = 'for the code of a documentation page: a store\'s page shows none'
/** The Markdown twin of a component that is in: what a merchant adds is that one. */
const twin = (type: string) => `the Markdown form of ${type}, which is in`

/** The components of `prose/`, which draw a page written in Markdown. */
const PROSE: Readonly<Record<string, string>> = {
  ...Object.fromEntries(['A', 'Blockquote', 'Em', 'H1', 'H2', 'H3', 'H4', 'Hr', 'Img', 'Li', 'Ol', 'P', 'Strong', 'Table', 'Tbody', 'Td', 'Th', 'Thead', 'Tr', 'Ul'].map(name => [name, TAG])),
  ...Object.fromEntries(['Code', 'CodeCollapse', 'CodeGroup', 'CodeIcon', 'CodePreview', 'CodeTree', 'Field', 'FieldGroup', 'Pre', 'Prompt', 'Script'].map(name => [name, DOCUMENTATION])),
  Accordion: twin('Accordion'),
  AccordionItem: twin('an item of Accordion'),
  Badge: twin('Badge'),
  Callout: twin('Alert'),
  Caution: twin('Alert'),
  Note: twin('Alert'),
  Tip: twin('Alert'),
  Warning: twin('Alert'),
  Card: twin('Card'),
  CardGroup: twin('PageGrid'),
  Collapsible: twin('Collapsible'),
  Icon: twin('Icon'),
  Kbd: twin('Kbd'),
  Steps: twin('Stepper'),
  Tabs: twin('Tabs'),
  TabsItem: twin('an item of Tabs'),
}

export function decideComponent(component: Pick<NuxtUiComponentFacts, 'name' | 'folder'>): ComponentDecision | undefined {
  if (!component.folder.startsWith('prose')) return COMPONENTS[component.name]
  const note = PROSE[component.name]
  return note === undefined ? undefined : { class: 'out', note }
}

// ---------------------------------------------------------------------------
// Props

/** What a prop becomes. `out` says why; every other kind is a setting, a slot or a list of items. */
export type PropDecision
  = | { as: 'text' | 'texts', max: number } // per language
    | { as: 'icon' | 'boolean' | 'link' | 'media' | 'date' | 'time' | 'newTab' }
    | { as: 'paidLink' } // a paid or affiliate link, which only the merchant knows: `rel` says so to search engines
    | { as: 'choice' }
    | { as: 'number', min: number, max: number, decimal?: true }
    | { as: 'group', of: 'avatar' | 'badge' | 'button' | 'cells' | 'values' } // a small object: its own settings, together
    | { as: 'slot' } // elements the merchant puts there
    | { as: 'items' } // child blocks, one per item
    | { as: 'data' } // the store's own data
    | { as: 'look' } // design tokens per part of the component
    | { as: 'action' } // the builder's actions
    | { as: 'out', why: string }

const out = (why: string): PropDecision => ({ as: 'out', why })
const text = (max: number): PropDecision => ({ as: 'text', max })
const number = (min: number, max: number): PropDecision => ({ as: 'number', min, max })

const WHY = {
  state: 'the component\'s own state while it is used',
  tag: 'the renderer chooses the tag, so headings keep their order',
  dom: 'where it is put in the page\'s DOM',
  keys: 'names the fields of a program\'s own objects: the builder\'s items have one shape',
  code: 'a function: a page holds data, never code',
  router: 'how the router loads a link: one rule for every link of the store',
  active: 'the look of the link to the current page: the design\'s',
  rows: 'an option of the table\'s program, not of what it shows',
  engine: 'an internal of the carousel\'s engine',
  attribute: 'an HTML attribute passed through, not a property of the component',
  name: 'derived from the node\'s id, so two fields never share one',
  focus: 'takes the page\'s focus when it opens, which loses a screen reader\'s place',
  virtual: 'for thousands of rows: a page holds at most 50 items',
  loading: 'shown by itself while its action runs',
  format: 'the language of the page decides it',
  panel: 'a program\'s options for the panel that opens',
  placed: 'a program\'s options for the panel that opens: the merchant sets `side` and `align`, the platform\'s own (`offered.ts`)',
  mouse: 'only for what opens under the mouse',
  way: 'there is always a way out of it: the button, Escape and a press beside it',
  dimmed: 'the page behind is always dimmed: what takes the press beside the window',
  unasked: 'a window nobody asked for covers the page, and search engines count it against it: an `alert` says it in its place',
  moving: 'it moves as every window of the store does, and not at all for a visitor who asked for less motion',
  under: 'a program\'s options for the list that opens: always under its field, or over it where there is no room',
  same: 'the same on every page of every store',
  part: 'a button inside the component: its icon and switch are settings, its look follows the component',
  deprecated: 'deprecated by Nuxt UI',
  replaced: 'another setting says it',
  chosen: 'nothing is chosen in the tree of a page: an item opens, or leads somewhere',
  look: 'one look for every field of a form: the design\'s',
  bare: 'a field shows its words and what is typed',
  alike: 'the same in every form, so its fields work alike',
  fieldLabel: 'its `label` is it',
  readonly: 'an empty field nobody can fill in: hide it instead',
  twoFields: 'from and to are two fields, each with its own words',
  priorPrice: 'it would strike the price through as an earlier one: the lowest price of the last 30 days (Directive 98/6/EC art. 6a) is a rule for goods, not services, and an earlier price of a service that nobody can prove is a misleading price claim (Directive 2005/29/EC). A product\'s reduction is worked out from its own prices',
  kept: 'what is closed stays in the page, so a search engine reads it and the browser\'s own search can open it',
} as const

const LONG_TEXT = 2000
const SHORT_TEXT = 200

/** What a merchant writes of a plan. The points are one text, a line for each: they are written, read and translated together. */
const PLAN: Readonly<Record<string, PropDecision>> = {
  title: text(SHORT_TEXT), badge: text(50), description: text(LONG_TEXT), price: text(50), billingPeriod: text(50), billingCycle: text(50),
  features: text(LONG_TEXT), tagline: text(SHORT_TEXT), terms: text(SHORT_TEXT), highlight: { as: 'boolean' }, variant: { as: 'choice' },
}

/** Props read by name, wherever they appear. A free text is only ever taken by name: a string may be a key, a URL or a class. */
const BY_NAME: Readonly<Record<string, PropDecision>> = {
  // Texts
  label: text(SHORT_TEXT), title: text(SHORT_TEXT), headline: text(SHORT_TEXT), description: text(LONG_TEXT), placeholder: text(SHORT_TEXT), text: text(SHORT_TEXT), alt: text(SHORT_TEXT), caption: text(SHORT_TEXT), legend: text(SHORT_TEXT),
  help: text(SHORT_TEXT), hint: text(SHORT_TEXT), tagline: text(SHORT_TEXT), terms: text(SHORT_TEXT), price: text(50), discount: text(50), billingCycle: text(50), billingPeriod: text(50), suffix: text(SHORT_TEXT), empty: text(SHORT_TEXT), xLabel: text(SHORT_TEXT), yLabel: text(SHORT_TEXT),
  ariaLabel: text(SHORT_TEXT), ariaDescription: text(LONG_TEXT),
  // Links
  leading: out('an icon stands at the start by itself: `trailing` puts it at the end'), leadingIcon: out('`icon` is it'),
  to: { as: 'link' }, target: { as: 'newTab' }, href: out(WHY.replaced), rel: { as: 'paidLink' },
  // Pictures
  src: { as: 'media' }, image: { as: 'media' }, light: { as: 'media' }, dark: { as: 'media' },
  // Small objects
  avatar: { as: 'group', of: 'avatar' }, badge: { as: 'group', of: 'badge' }, chip: { as: 'boolean' },
  prev: { as: 'group', of: 'button' }, next: { as: 'group', of: 'button' },
  // Elements
  actions: { as: 'slot' }, links: { as: 'slot' }, button: { as: 'slot' }, features: { as: 'slot' }, plans: { as: 'slot' }, versions: { as: 'slot' }, authors: { as: 'items' },
  items: { as: 'items' }, tiers: { as: 'items' }, sections: { as: 'items' }, columns: { as: 'items' }, data: { as: 'items' }, children: { as: 'items' },
  posts: { as: 'data' }, surround: { as: 'data' }, navigation: { as: 'data' }, locales: { as: 'data' }, groups: { as: 'data' }, page: { as: 'data' }, total: { as: 'data' }, itemsPerPage: { as: 'data' }, error: { as: 'data' }, providers: { as: 'data' }, fields: { as: 'data' },
  onClick: { as: 'action' }, onSubmit: { as: 'action' }, onSelect: { as: 'action' },
  // Looks
  class: { as: 'look' }, ui: { as: 'look' }, style: out(WHY.replaced), crossorigin: out(WHY.attribute),
  as: out(WHY.tag), unmountOnHide: out(WHY.kept),
  // State
  modelValue: out(WHY.state), modelModifiers: out('how a typed value is cleaned: the field\'s kind decides it'), open: out(WHY.state), active: out(WHY.state), checked: out(WHY.state), expanded: out(WHY.state), collapsed: out(WHY.state), status: { as: 'boolean' },
  loading: out(WHY.loading), loadingAuto: out(WHY.loading), loadingIcon: out(WHY.loading), loadingColor: out(WHY.loading), loadingAnimation: out(WHY.loading),
  // A table's, a list's and a palette's programs
  labelKey: out(WHY.keys), valueKey: out(WHY.keys), descriptionKey: out(WHY.keys), by: out(WHY.keys), getKey: out(WHY.keys), slot: out(WHY.keys), value: out(WHY.keys), trueValue: out(WHY.keys), falseValue: out(WHY.keys), nullableValue: out(WHY.keys), filterFields: out(WHY.keys), index: out(WHY.keys), categories: out(WHY.keys), id: out(WHY.name), name: out(WHY.name),
  fuse: out(WHY.code), ignoreFilter: out(WHY.keys), filter: { as: 'boolean' }, preserveGroupOrder: out(WHY.keys), createItem: out(WHY.keys), virtualize: out(WHY.virtual), selectionBehavior: out(WHY.keys), propagateSelect: out(WHY.keys), bubbleSelect: out(WHY.keys),
  resetModelValueOnClear: out(WHY.keys), resetSearchTermOnBlur: out(WHY.keys), resetSearchTermOnSelect: out(WHY.keys), searchInput: { as: 'boolean' }, searchDelay: out(WHY.same), input: out(WHY.part), back: { as: 'boolean' },
  // The DOM
  portal: out(WHY.dom), reference: out(WHY.dom), content: out(WHY.panel), modal: out('an overlay always holds the keyboard inside it'), autofocus: out(WHY.focus), autofocusDelay: out(WHY.focus), fixed: out('keeps an iPhone from zooming in: the design\'s, on every field'),
  viewport: out(WHY.dom), popover: out(WHY.part), viewControl: { as: 'boolean' }, arrow: { as: 'boolean' }, tooltip: { as: 'boolean' }, autoSaveId: out(WHY.state), storage: out(WHY.state), hitAreaMargins: out(WHY.dom),
  // Links and the router
  replace: out(WHY.router), prefetch: out(WHY.router), prefetchOn: out(WHY.router), noPrefetch: out(WHY.router), noRel: out(WHY.replaced), external: out(WHY.router), trailingSlash: out(WHY.router), viewTransition: out(WHY.router), custom: out(WHY.code), raw: out(WHY.active), ariaCurrentValue: out(WHY.active),
  exact: out(WHY.active), exactQuery: out(WHY.active), exactHash: out(WHY.active), activeClass: out(WHY.active), inactiveClass: out(WHY.active), exactActiveClass: out(WHY.active), prefetchedClass: out(WHY.active), activeColor: out(WHY.active), activeVariant: out(WHY.active),
  // Buttons inside a component
  close: { as: 'boolean' }, clear: { as: 'boolean' }, toggle: { as: 'boolean' }, fileDelete: { as: 'boolean' }, increment: { as: 'boolean' }, decrement: { as: 'boolean' }, prevMonth: out(WHY.part), nextMonth: out(WHY.part), prevYear: out(WHY.part), nextYear: out(WHY.part), menu: out(WHY.part), submit: { as: 'group', of: 'button' }, separator: { as: 'boolean' },
  // Texts of the visitor's language and formats
  locale: out(WHY.format), dir: out(WHY.format), textDirection: out(WHY.format), hourCycle: out(WHY.format), weekStartsOn: out(WHY.format), weekdayFormat: { as: 'choice' }, formatOptions: out(WHY.format),
  // Forms
  schema: out('each field\'s own rules make it'), state: out(WHY.state), validate: out(WHY.code), validateOn: out(WHY.same), validateOnInputDelay: out(WHY.same), eagerValidation: out(WHY.same), errorPattern: out(WHY.name), transform: out(WHY.code), nested: out('a form inside a form: a page has no use for one'), delimiter: out(WHY.code), otp: { as: 'boolean' },
  accept: { as: 'choice' }, kbds: { as: 'texts', max: 20 }, date: { as: 'date' }, defaultValue: out('a field starts empty, so the visitor\'s answer is their own'), autocomplete: out('each field says its own'), type: { as: 'choice' },
}

/** What a window that opens over the page leaves to the platform, whichever side it comes from. */
const WINDOW: Readonly<Record<string, PropDecision>> = {
  overlay: out(WHY.dimmed), transition: out(WHY.moving), close: out(WHY.way), closeIcon: out(WHY.same), dismissible: out(WHY.way), defaultOpen: out(WHY.unasked),
}

/** Decisions for one component's prop where its name means something else there. */
const BY_COMPONENT: Readonly<Record<string, Readonly<Record<string, PropDecision>>>> = {
  Accordion: { defaultValue: number(1, 50), type: { as: 'choice' } },
  Alert: { title: text(100), description: text(500) },
  Avatar: { alt: text(100), text: text(10), color: { as: 'choice' } },
  AvatarGroup: { max: number(1, 20) },
  Badge: { label: text(100) },
  Button: { label: text(100), type: out('a form\'s own button sends it') },
  Breadcrumb: { items: { as: 'data' } },
  Carousel: { items: { as: 'slot' }, prev: out(WHY.part), next: out(WHY.part), active: out('a carousel that is turned off is a row that is cut'), classNames: out('names for a program\'s own styles'), align: { as: 'choice' }, slidesToScroll: number(1, 6), startIndex: number(1, 50), duration: number(10, 60) },
  ChangelogVersions: { indicator: { as: 'boolean' }, indicatorMotion: { as: 'boolean' } },
  Chart: { index: out('the first column of the data names each point'), categories: { as: 'items' }, colors: out('each series has its own colour setting'), aspectRatio: number(1, 4), height: number(100, 800), width: out('as wide as its place'), initialWidth: out(WHY.dom), thickness: number(1, 80), definition: out(WHY.code), format: out(WHY.format), legend: { as: 'boolean' } },
  ChatMessage: { content: text(LONG_TEXT), actions: out(WHY.code), parts: text(LONG_TEXT), role: out('who wrote it changes nothing that is drawn: `side` places it'), metadata: out('a program\'s own notes on the message') },
  ChatShimmer: { duration: number(1, 10), spread: number(1, 10) },
  Chip: { text: text(10) },
  ColorModeAvatar: { alt: text(100), text: text(10) },
  ContentNavigation: { level: number(0, 3), defaultOpen: { as: 'boolean' } },
  ContentToc: { links: { as: 'data' }, title: text(SHORT_TEXT) },
  CheckboxGroup: { max: number(1, 50), legend: out(WHY.fieldLabel) },
  Collapsible: { disabled: out('a button that opens nothing') },
  DropdownMenu: { items: { as: 'items' }, content: out(WHY.placed), checkedIcon: out('nothing is ticked in the menu of a page'), externalIcon: out('the mark of a link that opens in a new tab is the design\'s'), filter: out('a menu of a page is short: `command_palette` searches the store'), disabled: out('a button that opens nothing'), defaultOpen: out(WHY.unasked) },
  Error: { redirect: { as: 'link' } },
  FooterColumns: { columns: { as: 'data' } },
  Header: { to: { as: 'link' }, title: text(SHORT_TEXT), menu: out(WHY.part) },
  Icon: { name: { as: 'icon' }, size: number(8, 256), mode: out('CSS, so the server draws it'), customize: out(WHY.code) },
  Input: { type: { as: 'choice' }, autocomplete: { as: 'choice' }, maxlength: number(1, 500), minlength: number(1, 500), min: out('for a number: `input_number`'), max: out('for a number: `input_number`') },
  InputDate: { range: out(WHY.twoFields), granularity: out('a day and a time are a field each: `input_time`'), placeholder: out('the date the calendar opens on: today'), step: out('counts by one'), minValue: { as: 'date' }, maxValue: { as: 'date' }, defaultPlaceholder: out('the date the calendar opens on: today') },
  InputTime: { placeholder: out('the time it starts from'), step: out('counts by one'), range: out(WHY.twoFields), minValue: { as: 'time' }, maxValue: { as: 'time' }, defaultPlaceholder: out('the time it starts from') },
  InputNumber: { min: number(-1_000_000, 1_000_000), max: number(-1_000_000, 1_000_000), step: { as: 'number', min: 0.01, max: 1_000_000, decimal: true }, startingValue: out('a field starts empty, so the visitor\'s answer is their own') },
  InputRating: { length: number(2, 10), step: out('whole stars') },
  Kbd: { value: text(20) },
  Link: { type: out(WHY.attribute), disabled: { as: 'boolean' } },
  Modal: { ...WINDOW, scrollable: out('what it holds scrolls in it, so its title and the way out stay in sight') },
  Popover: { content: out(WHY.placed), mode: out('what opens under the mouse is not there for a finger: it opens at a press'), openDelay: out(WHY.mouse), closeDelay: out(WHY.mouse), enableTouch: out(WHY.mouse), dismissible: out(WHY.way), defaultOpen: out(WHY.unasked) },
  Marquee: { repeat: number(2, 10) },
  NavigationMenu: { items: { as: 'data' }, delayDuration: out(WHY.same), skipDelayDuration: out(WHY.same) },
  PageAnchors: { links: { as: 'data' } },
  PageLinks: { links: { as: 'items' } },
  Separator: { label: text(100) },
  PageLogos: { marquee: { as: 'boolean' } },
  Pagination: { to: { as: 'data' }, defaultPage: out('the page\'s address says it'), siblingCount: number(0, 3) },
  PageSection: { orientation: out('words over elements are a free section, or a `card`: here they stand beside them'), links: out('buttons are elements, under the text'), features: out('each is a `page_feature`, under the text or beside it') },
  PricingPlan: { ...PLAN, orientation: out('all the plans stand one way, which the row of them says'), discount: out(WHY.priorPrice), scale: out('`highlight` and a small label tell one from the rest') },
  PricingPlans: { plans: { as: 'items' }, compact: out('the space between them is a step of `style`'), scale: out('no plan is drawn larger than the rest') },
  Progress: { max: out('its steps are shown one at a time, as a program moves them on: `stepper` shows them all'), animation: out('for a bar whose end nobody knows: one on a page has its number'), color: { as: 'choice' }, modelValue: number(0, 100), getValueLabel: out(WHY.code), getValueText: out(WHY.code) },
  ProgressGroup: { max: number(1, 1_000_000), color: { as: 'choice' } },
  ScrollArea: { items: { as: 'slot' }, shadow: { as: 'boolean' } },
  ColorModeSelect: { content: out(WHY.under) },
  LocaleSelect: { content: out(WHY.under) },
  RadioGroup: { legend: out(WHY.fieldLabel) },
  Select: { content: out(WHY.under), multiple: out('`checkbox_group` asks for several, all in sight') },
  Slideover: WINDOW,
  Splitter: { items: { as: 'items' }, storage: out(WHY.state), keyboardResizeBy: number(1, 50) },
  Stepper: { defaultValue: number(1, 50) },
  Table: { empty: out('a table with no rows is not drawn'), meta: out(WHY.rows), sticky: out('a table of a page is shown whole: it has no height of its own to scroll in'), state: out(WHY.rows), defaultColumn: out(WHY.rows), data: { as: 'items' }, columns: { as: 'items' }, onSelect: out(WHY.rows) },
  Tabs: { content: out('tabs that show nothing when they are pressed'), defaultValue: number(1, 50) },
  Textarea: { rows: number(2, 20), minlength: number(1, 5000) },
  Timeline: { defaultValue: number(1, 50) },
  Tree: { onToggle: out(WHY.code), defaultExpanded: out('each item has its own switch'), defaultValue: out(WHY.state), nested: out('two ways of writing the same list in the page'), multiple: out(WHY.chosen), color: out(WHY.chosen), onSelect: out(WHY.chosen) },
  // A person's, not a field's.
  User: { name: text(SHORT_TEXT) },
  CommandPalette: { placeholder: text(SHORT_TEXT), groups: { as: 'data' } },
}

/** Decisions for the settings of an item (`TabsItem`), where its name means something else than a component's. */
const BY_ITEM: Readonly<Record<string, PropDecision>> = {
  content: text(LONG_TEXT), children: { as: 'items' }, disabled: { as: 'boolean' }, defaultExpanded: { as: 'boolean' }, badge: text(50), date: text(50), value: out(WHY.keys), loading: out(WHY.loading), type: out(WHY.keys), color: { as: 'choice' }, icon: { as: 'icon' },
  order: out('the order of the items'), sizeUnit: out('always percent, so the panels keep their proportions on every screen'), minSize: number(0, 100), maxSize: number(0, 100), defaultSize: number(0, 100), collapsedSize: number(0, 100), title: text(SHORT_TEXT), features: { as: 'items' }, onUpdateChecked: out(WHY.code), onSelect: { as: 'action' }, onToggle: out(WHY.code), button: { as: 'group', of: 'button' }, tiers: { as: 'texts', max: SHORT_TEXT }, checked: out(WHY.state), chip: { as: 'boolean' }, tooltip: { as: 'text', max: SHORT_TEXT }, popover: out(WHY.part),
}
const BY_ITEM_TYPE: Readonly<Record<string, Readonly<Record<string, PropDecision>>>> = {
  DropdownMenuItem: { content: out(WHY.placed), kbds: out('names a key that would do nothing'), children: out('a menu in a menu has no room on a phone: `tree` has levels'), disabled: out('a link that leads nowhere is left out'), defaultOpen: out('it opens nothing'), filter: out('it opens nothing'), onSelect: out('it follows its link') },
  ProgressGroupItem: { value: number(0, 1_000_000), color: { as: 'choice' } },
  TreeItem: { onSelect: out(WHY.chosen) },
  CheckboxGroupItem: { icon: out(WHY.bare) },
  RadioGroupItem: { icon: out(WHY.bare) },
  SelectItem: { description: out(WHY.bare), icon: out(WHY.bare), avatar: out(WHY.bare), chip: out(WHY.bare), onSelect: out(WHY.code) },
}

/**
 * What a merchant sets of each field of a form: what it asks and what it
 * takes. How it looks is the same for all of them, so a form reads as one.
 */
const FIELD_SETTINGS: Readonly<Record<string, readonly string[]>> = {
  Checkbox: ['label', 'description', 'required', 'disabled'],
  CheckboxGroup: ['items', 'max', 'required', 'disabled'],
  Input: ['type', 'autocomplete', 'placeholder', 'minlength', 'maxlength', 'required', 'disabled'],
  InputDate: ['minValue', 'maxValue', 'required', 'disabled'],
  InputNumber: ['min', 'max', 'step', 'required', 'disabled'],
  InputRating: ['length', 'required', 'disabled'],
  InputTime: ['minValue', 'maxValue', 'required', 'disabled'],
  RadioGroup: ['items', 'required', 'disabled'],
  Select: ['items', 'placeholder', 'required', 'disabled'],
  Textarea: ['placeholder', 'rows', 'minlength', 'maxlength', 'required', 'disabled'],
}
/** Why a field lacks what other elements have. */
const FIELD_LACKS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(['color', 'variant', 'size', 'highlight', 'orientation', 'indicator'].map(name => [name, WHY.look])),
  ...Object.fromEntries(['icon', 'avatar', 'trailing', 'trailingIcon', 'selectedIcon', 'emptyIcon', 'indeterminateIcon', 'separatorIcon', 'incrementIcon', 'decrementIcon', 'arrow'].map(name => [name, WHY.bare])),
  readonly: WHY.readonly,
}

const NUMBERS: Readonly<Record<string, PropDecision>> = {
  duration: number(0, 10_000), closeDelay: number(0, 2000), openDelay: number(0, 2000), delayDuration: number(0, 2000), pressOpenDelay: number(300, 2000), numberOfMonths: number(1, 3), maximumDays: number(1, 365), yearsPerPage: number(4, 24), autoresizeDelay: number(0, 1000),
  rows: number(1, 20), maxrows: number(1, 40), spacingOffset: number(0, 200), siblingCount: number(0, 3), dragThreshold: number(0, 100), inViewThreshold: number(0, 1), length: number(1, 20),
}

/** Embla's, TanStack's and TipTap's own options, which a Nuxt UI component takes and passes on. */
const CAROUSEL_OPTIONS = new Set(['loop', 'containScroll', 'dragFree', 'skipSnaps'])

/** HTML attributes a form field needs; every other one is passed through and stays out. */
const HTML_IN: Readonly<Record<string, PropDecision>> = {
  maxlength: number(1, 5000), minlength: number(0, 5000), min: number(-1_000_000, 1_000_000), max: number(-1_000_000, 1_000_000), step: number(0, 1_000_000), readonly: { as: 'boolean' },
}

/** What `name` of a component (or, with `item`, of its item type) becomes; `undefined` when no decision covers it. */
export function decideProp(component: string, name: string, prop: NuxtUiPropFacts, item?: string): PropDecision | undefined {
  const made = decisionOf(component, name, prop, item)
  if (!made || item || COMPONENTS[component]?.class !== 'field' || ['out', 'look'].includes(made.as) || FIELD_SETTINGS[component]?.includes(name)) return made
  return out(FIELD_LACKS[name] ?? WHY.alike)
}

function decisionOf(component: string, name: string, prop: NuxtUiPropFacts, item?: string): PropDecision | undefined {
  if (prop.deprecated) return out(WHY.deprecated)
  const own = item ? BY_ITEM_TYPE[item]?.[name] ?? BY_ITEM[name] : BY_COMPONENT[component]?.[name]
  if (own) return own
  if (prop.source === 'html') return HTML_IN[name] ?? out(WHY.attribute)
  if (component === 'Table' && (prop.source === 'other' || /Options$/.test(name) || /^on[A-Z]/.test(name) || name === 'renderFallbackValue')) return out(WHY.rows)
  if (component === 'Carousel' && prop.source === 'other') return CAROUSEL_OPTIONS.has(name) ? byShape(prop) : out(WHY.engine)
  if (NUMBERS[name] && prop.shape !== 'choice') return NUMBERS[name]
  if (Object.hasOwn(BY_NAME, name)) {
    return BY_NAME[name]
  }
  if (prop.shape === 'function') return out(WHY.code)
  return byShape(prop)
}

/** A prop whose type says by itself what a merchant sets: a yes or no, one of a list, an icon. A text or an object never does. */
function byShape(prop: NuxtUiPropFacts): PropDecision | undefined {
  switch (prop.shape) {
    case 'boolean': return { as: 'boolean' }
    case 'choice': return { as: 'choice' }
    case 'icon': return { as: 'icon' }
    default:
      // `boolean | { options }`: on or off, with the component's own options.
      return prop.type.startsWith('boolean |') ? { as: 'boolean' } : undefined
  }
}

// ---------------------------------------------------------------------------
// Slots and events

export type SlotDecision
  = | { as: 'elements' } // takes elements
    | { as: 'trigger' } // the button that opens it
    | { as: 'items' } // drawn once per item: the item's own settings and elements
    | { as: 'out', why: string }

const SLOT_ELEMENTS = new Set(['default', 'header', 'body', 'footer', 'top', 'bottom', 'left', 'right', 'actions', 'links', 'features', 'button', 'files-top', 'files-bottom', 'content-top', 'content-bottom', 'body-top', 'body-bottom', 'validation'])
/** Containers that hand each of their slots to the component they repeat. */
const PROXIED: Readonly<Record<string, string>> = { PricingPlans: 'plan' }
/** Overlays and disclosures: their default slot is what opens them. */
const TRIGGERED = new Set(['Modal', 'Slideover', 'Popover', 'DropdownMenu', 'Collapsible'])

/** Slots that would take the place of what the settings say, or of another slot. */
const REPLACING: Readonly<Record<string, readonly string[]>> = {
  Card: ['header'],
  ChatMessage: ['header', 'body'],
  Empty: ['header', 'body'],
  // The title is what a window is called, and beside it stands the way out alone.
  Modal: ['header', 'actions'],
  Slideover: ['header', 'actions'],
}

/** Slots nothing is put in, though they would take elements, with why. */
const SPARE: Readonly<Record<string, { slots: readonly string[], why: string }>> = {
  PageSection: { slots: ['top', 'bottom', 'header', 'footer', 'links', 'features'], why: 'under the text and beside it are the two places' },
  PageFeature: { slots: ['default'], why: 'its title and its text stand there' },
  PricingPlan: { slots: ['header', 'body', 'footer'], why: 'a plan is its texts and its button' },
  PricingPlans: { slots: ['default'], why: 'the plans stand there' },
}

export function decideSlot(component: NuxtUiComponentFacts, decision: ComponentDecision, name: string): SlotDecision {
  if (SPARE[component.name]?.slots.includes(name)) return { as: 'out', why: SPARE[component.name]!.why }
  if (component.name === 'Carousel' && name === 'default') return { as: 'elements' }
  if (component.name === 'PricingPlans' && name === 'button') return { as: 'items' }
  if (component.name === 'Table' && name.startsWith('body-')) return { as: 'out', why: 'between the rows of a table only rows may stand' }
  if (component.name === 'Tabs' && name.startsWith('list-')) return { as: 'out', why: 'inside the list of tabs, where a screen reader is told there are tabs alone' }
  if (REPLACING[component.name]?.includes(name)) return { as: 'out', why: 'it would take the place of the texts and the buttons' }
  if (component.name === 'DropdownMenu' && name.startsWith('content-')) return { as: 'out', why: 'inside a menu, where a screen reader is told there are its links alone' }
  if (decision.class === 'field') return { as: 'out', why: 'the field\'s settings fill it' }
  if (name === 'default' && TRIGGERED.has(component.name)) return { as: 'trigger' }
  if (name === 'content') {
    if (component.name === 'Chip') return { as: 'out', why: 'its text fills it' }
    return ['Popover', 'Collapsible'].includes(component.name)
      ? { as: 'elements' }
      : Object.hasOwn(component.props, 'items') ? { as: 'items' } : { as: 'out', why: 'replaces the whole component, its title for a screen reader included: `body` holds the elements' }
  }
  if (Object.hasOwn(component.props, 'items') && ['default', 'leading', 'trailing', 'body', 'title', 'description', 'date', 'indicator', 'wrapper', 'label'].includes(name)) return { as: 'items' }
  if (/^(?:item|link|tier|section|feature|group|column|file)-/.test(name) || ['item', 'link', 'tier', 'part', 'files', 'file'].includes(name)) return { as: 'items' }
  if (Object.hasOwn(component.props, name) && !['actions', 'links', 'button', 'features'].includes(name)) return { as: 'out', why: 'the setting of the same name fills it' }
  if (['leading', 'trailing', 'avatar'].includes(name)) return { as: 'out', why: 'the icon and picture settings fill it' }
  if (decision.class === 'working') return { as: 'out', why: 'the store\'s data fills it' }
  if (name === 'default' && decision.class === 'element' && component.name !== 'Link') return { as: 'out', why: 'the text and icon settings fill it' }
  if (PROXIED[component.name] && name !== 'default') return { as: 'out', why: `each ${PROXIED[component.name]} it holds has its own` }
  if (name === 'expanded' || name === 'anchor' || (component.name === 'PricingPlan' && name === 'features')) return { as: 'out', why: 'a setting fills it' }
  if (SLOT_ELEMENTS.has(name)) return { as: 'elements' }
  return { as: 'out', why: 'a working part of the component' }
}

export type EventDecision = { as: 'action' } | { as: 'out', why: string }

export function decideEvent(component: string, name: string): EventDecision {
  if (name === 'submit') return { as: 'action' }
  if (name.startsWith('update:')) return { as: 'out', why: 'the component keeps its own state' }
  if (COMPONENTS[component]?.class === 'field') return { as: 'out', why: 'the form reads the field' }
  return { as: 'out', why: 'something the component tells a program: a page has none' }
}

/** The values of a choice whose type is a plain string or a program's: the ones a store has a use for. */
export const CHOICES: Readonly<Record<string, readonly string[]>> = {
  'Input.type': ['text', 'email', 'tel', 'url'],
  // An email, a phone or an address on the web says so by its type. HTML takes the whole address (`street-address`) in a field of several lines alone.
  'Input.autocomplete': ['name', 'given-name', 'family-name', 'organization', 'address-line1', 'address-level2', 'postal-code'],
  'Carousel.align': ['start', 'center', 'end'],
  'Progress.color': ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'],
  'ProgressGroup.color': ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'],
  'chart_series.color': ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'],
  // Left out, it starts where the text is read from.
  'table_column.align': ['center', 'end'],
  // Not `solid`: a store's own button does not show on the ground it paints.
  'pricing_plan.variant': ['soft', 'subtle'],
  'ProgressGroupItem.color': ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'],
}

/** Items a component takes only as a program's objects (a table's column definitions), with the settings the builder gives them. */
export const OWN_ITEMS: Readonly<Record<string, readonly { prop: string, type: string, settings: Readonly<Record<string, PropDecision>> }[]>> = {
  Table: [
    { prop: 'columns', type: 'table_column', settings: { label: text(SHORT_TEXT), align: { as: 'choice' } } },
    { prop: 'data', type: 'table_row', settings: { cells: { as: 'group', of: 'cells' } } },
  ],
  Chart: [
    { prop: 'categories', type: 'chart_series', settings: { label: text(SHORT_TEXT), color: { as: 'choice' } } },
    { prop: 'data', type: 'chart_point', settings: { label: text(SHORT_TEXT), values: { as: 'group', of: 'values' } } },
  ],
  PricingPlans: [{ prop: 'plans', type: 'pricing_plan', settings: PLAN }],
  PageLogos: [{ prop: 'items', type: 'page_logo', settings: { src: { as: 'media' }, alt: text(SHORT_TEXT), icon: { as: 'icon' } } }],
}

/**
 * The decisions about a part Nuxt UI does not have (any more): a name in a
 * table above that no component, property or item answers to. An update that
 * takes something away says so here, instead of leaving a rule nobody reads.
 */
export function staleDecisions(components: readonly NuxtUiComponentFacts[]): string[] {
  const stale: string[] = []
  const byName = new Map(components.filter(({ folder }) => !folder.startsWith('prose')).map(component => [component.name, component]))
  const items = new Map(components.flatMap(component => Object.entries(component.items)))
  const propNames = new Set(components.flatMap(component => [...Object.keys(component.props)]))
  const itemPropNames = new Set([...items.values()].flatMap(item => Object.keys(item)))
  const report = (where: string, names: readonly string[], known: (name: string) => boolean) => {
    for (const name of names) if (!known(name)) stale.push(`${where}${name}: a decision about something Nuxt UI does not have`)
  }
  report('', Object.keys(COMPONENTS), name => byName.has(name))
  report('prose/', Object.keys(PROSE), name => components.some(component => component.folder.startsWith('prose') && component.name === name))
  report('', Object.keys(BY_COMPONENT), name => byName.has(name))
  for (const [component, props] of Object.entries(BY_COMPONENT)) report(`${component}.`, Object.keys(props), name => byName.get(component)?.props[name] !== undefined)
  report('', Object.keys(FIELD_SETTINGS), name => byName.has(name))
  for (const [component, names] of Object.entries(FIELD_SETTINGS)) report(`${component}.`, names, name => byName.get(component)?.props[name] !== undefined)
  report('', Object.keys(BY_ITEM_TYPE), name => items.has(name))
  for (const [item, props] of Object.entries(BY_ITEM_TYPE)) report(`${item}.`, Object.keys(props), name => items.get(item)?.[name] !== undefined)
  report('any component\'s ', [...Object.keys(BY_NAME), ...Object.keys(NUMBERS), ...Object.keys(HTML_IN)], name => propNames.has(name) || itemPropNames.has(name))
  report('any item\'s ', Object.keys(BY_ITEM), name => itemPropNames.has(name))
  report('the choice ', Object.keys(CHOICES), (key) => {
    const [owner, name] = key.split('.') as [string, string]
    if (Object.values(OWN_ITEMS).flat().some(({ type, settings }) => type === owner && settings[name])) return true
    return owner === '*' ? propNames.has(name) : (byName.get(owner)?.props ?? items.get(owner))?.[name] !== undefined
  })
  for (const [component, own] of Object.entries(OWN_ITEMS)) report(`${component}.`, own.map(({ prop }) => prop), name => byName.get(component)?.props[name] !== undefined)
  return stale
}
