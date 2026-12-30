/** Focus is the line turning accent, two pixels wide, rather than an outline floating off a field. */
const FOCUSED = 'focus-visible:outline-0 focus-visible:ring-2'
/** The same for a field whose focus is on a part inside it (a day, a tag). */
const FOCUSED_WITHIN = 'has-focus-visible:outline-0 has-focus-visible:ring-2'

/**
 * What a field has at each size: as tall as a button of that size, which often
 * stands beside it. `line` is the height of one line, `least` that of a field
 * that may wrap, `rows` the room over and under the rows of a long text, which
 * with one row is as tall as a line. An icon has its own width and a gap after
 * the inset (`afterIcon`), and a number's buttons are as wide as they are tall.
 */
const FIELD_SIZES = {
  sm: {
    line: 'h-9', least: 'min-h-9', rows: 'py-2.5', rowsIcon: 'inset-y-2.5', inset: 'px-3', gap: 'gap-1.5', start: 'ps-3', end: 'pe-3',
    afterIcon: 'ps-8.5', beforeIcon: 'pe-8.5', afterButton: 'ps-9', beforeButton: 'pe-9', text: 'md:text-sm/4',
  },
  md: {
    line: 'h-11', least: 'min-h-11', rows: 'py-3', rowsIcon: 'inset-y-3', inset: 'px-3.5', gap: 'gap-2', start: 'ps-3.5', end: 'pe-3.5',
    afterIcon: 'ps-10', beforeIcon: 'pe-10', afterButton: 'ps-11', beforeButton: 'pe-11', text: 'md:text-[0.9375rem]',
  },
  lg: {
    line: 'h-13', least: 'min-h-13', rows: 'py-4', rowsIcon: 'inset-y-4', inset: 'px-4', gap: 'gap-2', start: 'ps-4', end: 'pe-4',
    afterIcon: 'ps-11', beforeIcon: 'pe-11', afterButton: 'ps-13', beforeButton: 'pe-13', text: 'md:text-base/5',
  },
  xl: {
    line: 'h-14', least: 'min-h-14', rows: 'py-4', rowsIcon: 'inset-y-4', inset: 'px-4', gap: 'gap-2', start: 'ps-4', end: 'pe-4',
    afterIcon: 'ps-12', beforeIcon: 'pe-12', afterButton: 'ps-14', beforeButton: 'pe-14', text: 'md:text-base',
  },
} as const
type FieldSize = keyof typeof FIELD_SIZES
type FieldParts = (typeof FIELD_SIZES)[FieldSize]

const eachSize = <T>(of: (parts: FieldParts) => T) =>
  Object.fromEntries(Object.entries(FIELD_SIZES).map(([size, parts]) => [size, of(parts)])) as Record<FieldSize, T>
const forSizes = <T extends object>(of: (parts: FieldParts) => readonly T[]) =>
  (Object.keys(FIELD_SIZES) as FieldSize[]).flatMap(size => of(FIELD_SIZES[size]).map(variant => ({ size, ...variant })))

/**
 * A field a visitor fills in: every kind has the same height, corners,
 * line, text and focus, since they stand beside each other in a form.
 */
const field = <T>(size: Record<FieldSize, T>, focused: string = FOCUSED) => ({
  slots: {
    base: 'rounded-sm',
  },
  variants: {
    size,
    variant: {
      outline: 'ring-default',
    },
  },
  compoundVariants: [
    { color: 'secondary' as const, variant: ['outline' as const, 'subtle' as const], class: focused },
    // From `md` up. Phones keep Nuxt UI's 16px: anything smaller makes iOS
    // zoom into the field on focus.
    ...forSizes(({ text }) => [{ fixed: false, class: text }]),
  ],
  defaultVariants: {
    color: 'secondary' as const,
  },
})

/** A field with room for an icon, or a list's arrow, at either end. */
const withIcons = <T>(size: Record<FieldSize, T>, focused?: string) => {
  const theme = field(size, focused)
  return {
    ...theme,
    compoundVariants: [
      ...theme.compoundVariants,
      ...forSizes(({ afterIcon }) => [{ leading: true, class: afterIcon }]),
      ...forSizes(({ beforeIcon }) => [{ trailing: true, class: beforeIcon }]),
    ],
  }
}

const LINE = eachSize(({ line, inset, gap, start, end }) => ({ base: `${line} ${inset} ${gap}`, leading: start, trailing: end }))
const INPUT = withIcons(LINE)
const NUMBER = field(eachSize(({ line, inset, gap }) => `${line} ${inset} ${gap}`))

/**
 * Groove Volt's component theme: the shapes and sizes of its design
 * system, in `app.config.ts`'s `ui` shape.
 *
 * `app/plugins/design.ts` lays this over the request's app config for
 * every Volt tenant (`applyUiTheme`), so it reads as a second config
 * layer: classes here join the base config's and win their conflicts,
 * compound variants run after the base's. The base config itself stays
 * untouched — it is what the webside tree renders with.
 *
 * Colours are NOT here: they are the tokens under `[data-design="volt"]`
 * in `main.css`. A component that needs one names the semantic token
 * (`bg-elevated`, `ring-default`, `text-accent`), never a hex, so a
 * tenant's accent and the dark scheme reach it.
 *
 * Sizes come from the board (`design/groove-volt`): controls are 36 px
 * (`sm`), 44 px (`md`, the default) and 52 px (`lg`) tall, buttons and
 * badges are pills, inputs have a 12 px radius (`rounded-sm` on a
 * 0.75 rem `--ui-radius`) and cards 18 px (`rounded-md`).
 */
export const VOLT_UI = {
  container: {
    base: 'lg:px-12',
  },

  button: {
    slots: {
      base: 'rounded-full font-semibold',
    },
    variants: {
      size: {
        // A MINIMUM height, not a fixed one: a label button is exactly
        // the board's height either way, but a button that wraps content
        // — the product gallery's image buttons — was cropped to 44px.
        xs: { base: 'min-h-8 px-3 text-xs gap-1.5', leadingIcon: 'size-4', trailingIcon: 'size-4' },
        sm: { base: 'min-h-9 px-3.5 text-sm gap-2', leadingIcon: 'size-4', trailingIcon: 'size-4' },
        md: { base: 'min-h-11 px-5 text-[0.9375rem] gap-2', leadingIcon: 'size-5', trailingIcon: 'size-5' },
        lg: { base: 'min-h-13 px-6.5 text-base gap-2', leadingIcon: 'size-5', trailingIcon: 'size-5' },
        xl: { base: 'min-h-14 px-7 text-base gap-2.5', leadingIcon: 'size-6', trailingIcon: 'size-6' },
      },
    },
    compoundVariants: [
      // An icon-only button is a circle of the control's height.
      { size: 'xs', square: true, class: 'w-8 px-0 justify-center' },
      { size: 'sm', square: true, class: 'w-9 px-0 justify-center' },
      { size: 'md', square: true, class: 'w-11 px-0 justify-center' },
      { size: 'lg', square: true, class: 'w-13 px-0 justify-center' },
      { size: 'xl', square: true, class: 'w-14 px-0 justify-center' },
      // The outline button keeps its white face and darkens its line.
      { color: 'neutral', variant: 'outline', class: 'ring-default hover:ring-accented hover:bg-default active:bg-default' },
      // A tinted button's words stay in its own colour, dark enough on Volt
      // to read on the tint, unlike the base stylesheet's.
      ...(['primary', 'success', 'info', 'warning', 'error'] as const).flatMap(color =>
        (['soft', 'subtle'] as const).map(variant => ({ color, variant, class: { base: `text-${color}` } }))),
    ],
  },

  alert: {
    compoundVariants: (['soft', 'subtle'] as const).map(variant => ({
      // Dark enough to read on its own tint, unlike the base stylesheet's.
      color: 'info' as const,
      variant,
      class: { title: 'text-info', description: 'text-info' },
    })),
  },

  badge: {
    slots: {
      base: 'rounded-full font-bold',
    },
    variants: {
      size: {
        sm: { base: 'h-5 px-2 text-[0.6875rem] gap-1' },
        md: { base: 'h-6 px-2.25 text-xs gap-1' },
        lg: { base: 'h-7.5 px-3 text-xs gap-1.5' },
      },
    },
    compoundVariants: [
      // Statuses are a tint with the status colour as text — dark
      // enough on Volt to read at 5.4:1 or better, unlike the base
      // stylesheet's lighter greens and ambers.
      { color: 'success', variant: 'soft', class: 'bg-(--ui-success-soft) text-success' },
      { color: 'warning', variant: 'soft', class: 'bg-(--ui-warning-soft) text-warning' },
      { color: 'error', variant: 'soft', class: 'bg-(--ui-error-soft) text-error' },
      { color: 'info', variant: 'soft', class: 'bg-(--ui-info-soft) text-info' },
      { color: 'secondary', variant: 'soft', class: 'bg-(--ui-secondary-soft) text-accent' },
      { color: 'error', variant: 'subtle', class: 'text-error' },
      { color: 'info', variant: 'subtle', class: 'text-info' },
      // The ink on its tint: the text's own, which reads whatever action colour a store picks.
      { color: 'primary', variant: 'soft', class: 'text-highlighted' },
      { color: 'primary', variant: 'subtle', class: 'text-highlighted' },
      { color: 'neutral', variant: 'soft', class: 'bg-elevated text-toned' },
      { color: 'neutral', variant: 'outline', class: 'ring-default bg-default text-toned' },
    ],
  },

  breadcrumb: {
    slots: {
      link: 'text-[0.8125rem] font-semibold',
      separatorIcon: 'size-4',
    },
    variants: {
      active: {
        false: { link: 'font-semibold' },
      },
    },
    defaultVariants: {
      color: 'neutral',
    },
  },

  kbd: {
    base: 'rounded-xs font-mono font-semibold normal-case',
    variants: {
      size: {
        md: 'h-5.5 px-1.5 text-[0.6875rem]',
      },
    },
    compoundVariants: [
      { color: 'neutral', variant: 'outline', class: 'ring-default bg-muted text-muted' },
    ],
  },

  chip: {
    slots: {
      base: 'font-mono font-bold',
    },
    variants: {
      size: {
        '3xl': 'h-4.5 min-w-4.5 px-1 text-[0.6875rem]',
      },
    },
  },

  card: {
    slots: {
      root: 'rounded-md',
    },
  },

  formField: {
    slots: {
      label: 'text-[0.8125rem] font-semibold text-toned',
      description: 'text-xs text-muted',
      help: 'text-xs text-muted',
    },
  },

  input: {
    ...INPUT,
    // Text before the line (a phone's dial code) is as large as the line's own.
    compoundVariants: [...INPUT.compoundVariants, ...forSizes(({ text }) => [{ fixed: false, class: { leading: text } }])],
  },
  select: withIcons(LINE),
  selectMenu: withIcons(LINE),
  // The gap between a date's parts is Nuxt UI's own.
  inputDate: withIcons(eachSize(({ line, inset, start, end }) => ({ base: `${line} ${inset}`, leading: start, trailing: end })), FOCUSED_WITHIN),
  inputMenu: withIcons(eachSize(({ least, inset, gap, start, end }) => ({ base: `${least} ${inset} ${gap}`, leading: start, trailing: end })), `${FOCUSED} ${FOCUSED_WITHIN}`),
  textarea: withIcons(eachSize(({ rows, rowsIcon, inset, gap, start, end }) => ({ base: `${rows} ${inset} ${gap}`, leading: `${start} ${rowsIcon}`, trailing: `${end} ${rowsIcon}` }))),
  inputNumber: {
    ...NUMBER,
    compoundVariants: [
      ...NUMBER.compoundVariants,
      ...forSizes(({ afterButton }) => [{ decrement: true, class: afterButton }]),
      ...forSizes(({ beforeButton }) => [{ increment: true, class: beforeButton }]),
    ],
  },

  // A code is six boxes the board draws 48×56 with a 12px radius, the
  // digits in the mono face at 22px — the sign-in, verification and
  // two-step pages all use the `xl` size. Where six do not fit, as
  // on a 320px phone, they narrow to the space there is.
  pinInput: {
    slots: {
      root: 'max-w-full gap-2',
      base: 'min-w-0 rounded-[0.75rem] font-mono font-semibold',
    },
    variants: {
      size: {
        xl: { base: 'h-14 w-12 text-[1.375rem]' },
      },
      variant: {
        outline: 'ring-default',
      },
    },
    defaultVariants: {
      color: 'secondary',
    },
  },

  // A choice is the accent, as the boards draw every one: a card choice
  // is a white card with a 14px radius that turns accent-tinted with an
  // accent edge when chosen. The base theme tints at 10% behind an edge
  // at half strength, which read as hovered rather than chosen.
  radioGroup: {
    compoundVariants: [
      { variant: 'card', class: { item: 'rounded-[0.875rem] bg-default' } },
      {
        variant: 'card',
        color: 'secondary',
        class: { item: 'has-data-[state=checked]:border-secondary has-data-[state=checked]:bg-(--ui-secondary-soft)' },
      },
    ],
    defaultVariants: {
      color: 'secondary',
    },
  },

  // Overlays dim the page with the scrim token, as the boards draw them —
  // ink at 45% (black at 60% in the dark scheme) rather than a light
  // wash. A modal sets its overlay through a variant, the others through
  // the slot.
  modal: {
    variants: {
      overlay: {
        true: { overlay: 'bg-(--ui-scrim)' },
      },
    },
  },

  slideover: {
    slots: {
      overlay: 'bg-(--ui-scrim)',
    },
  },

  drawer: {
    slots: {
      overlay: 'bg-(--ui-scrim)',
    },
  },

  switch: {
    slots: {
      // Off is a neutral track, on is the accent. The base theme draws
      // off as the accent at half strength, for 3:1 against its ground —
      // on Volt that reads as a lighter "on". Dimmed grey keeps the 3:1
      // (3.4:1 on white) without looking switched on.
      base: 'data-[state=unchecked]:bg-(--ui-text-dimmed) data-[state=unchecked]:dark:bg-(--ui-text-dimmed)',
    },
  },

  checkbox: {
    slots: {
      // 6px: on Volt's 12px `--ui-radius` the base's `rounded-sm`
      // turned a 20px box into a circle, which reads as a radio.
      base: 'rounded-[0.375rem]',
    },
    defaultVariants: {
      color: 'secondary',
    },
  },

  navigationMenu: {
    compoundVariants: [
      // The bar's link is a semibold pill: `toned` at rest, ink on the
      // `elevated` fill when hovered or open. The current section keeps
      // the base theme's ink on `elevated`.
      { orientation: 'horizontal', variant: 'pill', class: { link: 'font-semibold before:rounded-full' } },
      { orientation: 'horizontal', variant: 'pill', active: false, class: { link: 'text-toned' } },
      {
        orientation: 'horizontal',
        variant: 'pill',
        active: false,
        disabled: false,
        class: { link: 'hover:before:bg-elevated data-[state=open]:before:bg-elevated' },
      },
    ],
  },
} satisfies UiTheme
