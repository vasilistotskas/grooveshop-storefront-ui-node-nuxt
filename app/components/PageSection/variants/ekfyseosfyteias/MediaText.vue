<script lang="ts" setup>
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * A photograph with its caption on one side, the argument on the other.
 *
 * `body` is plain text: blank lines split paragraphs and `emphasis` (the
 * first occurrence of that phrase) is set in bold as an element, never as
 * interpolated HTML. `bullets` are rows between dashed rules; a bullet
 * written `Label: value` prints its label in bold, which is how the
 * funding page lists its facts. `specs` are comparison cards under the
 * rows: a name, a model line and a short table, set in the same dashed
 * rules. `decor` is not read.
 *
 * The photograph has no alt prop of its own, so `note` is both: it is the
 * image's alt text, and its visible caption is hidden from assistive
 * technology so it is not read twice. No note, no alt (decorative).
 *
 * The heading's size follows its length: a title past `LONG_HEADING`
 * characters (an operation's official name, say) takes the artboards'
 * card-title scale instead of the display one, which would set it in
 * seven lines.
 */
// The section row hands over every prop its type admits. The ones this
// band does not read must not fall through onto it as DOM attributes.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  eyebrow?: string
  heading?: string
  body?: string
  emphasis?: string
  /** The photograph's caption. */
  note?: string
  bullets?: Array<{ text: string, nodeId?: string }>
  specs?: Array<{
    nodeId?: string
    label?: string
    name: string
    subtitle?: string
    rows?: Array<{ label: string, value: string, nodeId?: string }>
  }>
  /** The `image` part (`media_text`'s `static`). */
  image?: ImageElementProps
  imagePosition?: 'left' | 'right'
  /** The `button` part (`media_text`'s `static`). */
  primaryButton?: ButtonElementProps
  surface?: 'default' | 'muted'
}>()

const mark = useBuilderMark()
const imageElement = useImageElement()
const buttonElement = useButtonElement()

const LONG_HEADING = 60

const longHeading = computed(() => (props.heading?.length ?? 0) > LONG_HEADING)

const imageFirst = computed(() => props.imagePosition !== 'right')

const picture = computed(() => imageElement(props.image))
const shown = computed(() => imagePartShown(picture.value, false))

/** The picture's description, else the caption under it. */
const alt = computed(() => imagePartAlt(picture.value, shown.value, props.note || ''))

const primary = computed(() => buttonElement(props.primaryButton, { color: 'neutral', variant: 'solid', size: 'xl' }))

/** The tenant's own link: the merchant chose neither colour, style, size nor icon. */
const ownLink = (button: ButtonElement) => button.ownLook && button.ownSize && !button.icon

/**
 * The body as paragraphs, each split around `emphasis` so the phrase
 * becomes a real element. Only its first occurrence is marked: a
 * merchant naming a phrase means the one they wrote.
 */
const paragraphs = computed(() => {
  const phrase = props.emphasis
  let marked = false

  return (props.body ?? '')
    .split(/\r?\n\s*\r?\n/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const at = !marked && phrase ? paragraph.indexOf(phrase) : -1
      if (at === -1) return [{ text: paragraph, strong: false }]
      marked = true
      return [
        { text: paragraph.slice(0, at), strong: false },
        { text: phrase!, strong: true },
        { text: paragraph.slice(at + phrase!.length), strong: false },
      ].filter(part => part.text.length > 0)
    })
})

/** `Label: value` → both halves; a bullet without the separator is all value. */
const rows = computed(() => (props.bullets ?? []).map(({ text, nodeId }) => {
  const at = text.indexOf(': ')
  return at === -1
    ? { nodeId, label: '', value: text }
    : { nodeId, label: text.slice(0, at), value: text.slice(at + 2) }
}))
</script>

<template>
  <section
    v-if="heading || body || shown"
    :class="surface === 'muted' ? 'bg-(--fy-raised)' : 'bg-(--fy-ground)'"
    :data-fy-surface="surface === 'muted' ? undefined : 'ground'"
  >
    <div
      class="
        mx-auto grid w-full max-w-[1280px] items-center gap-x-[72px] gap-y-12
        px-6 py-[clamp(64px,8vw,112px)]
      "
      :class="shown
        ? 'grid-cols-[repeat(auto-fit,minmax(min(460px,100%),1fr))]'
        : 'grid-cols-1'"
    >
      <figure
        v-if="shown"
        class="flex flex-col gap-3"
        :class="!imageFirst && 'lg:order-2'"
      >
        <ImgWithFallback
          v-bind="picture?.mark"
          :src="shown.path"
          :alt="alt"
          :width="960"
          :height="720"
          sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:640px"
          class="
            block aspect-4/3 w-full rounded-[28px] bg-(--fy-chip) object-cover
          "
          fit="cover"
          densities="x1 x2"
          loading="lazy"
        />
        <figcaption
          v-if="note"
          :aria-hidden="alt === note ? 'true' : undefined"
          class="text-sm text-(--fy-text-muted)"
        >
          {{ note }}
        </figcaption>
      </figure>

      <div
        class="flex flex-col items-start gap-5"
        :class="!imageFirst && 'lg:order-1'"
      >
        <p
          v-if="eyebrow"
          class="
            text-[13px] font-bold tracking-[0.16em] text-(--fy-eyebrow)
            uppercase
          "
        >
          {{ eyebrow }}
        </p>

        <h2
          v-if="heading"
          class="font-display text-balance text-(--fy-text)"
          :class="longHeading
            ? 'text-[clamp(28px,2.6vw,36px)] leading-[1.1] font-bold'
            : `
              text-[clamp(38px,4.2vw,62px)] leading-[1.02] font-extrabold
              tracking-[-0.015em]
            `"
        >
          {{ heading }}
        </h2>

        <p
          v-for="(parts, index) in paragraphs"
          :key="index"
          class="text-[18px] leading-[1.7] text-pretty text-(--fy-text-muted)"
        >
          <template
            v-for="(part, partIndex) in parts"
            :key="partIndex"
          >
            <strong
              v-if="part.strong"
              class="font-bold text-(--fy-text)"
            >{{ part.text }}</strong>
            <template v-else>
              {{ part.text }}
            </template>
          </template>
        </p>

        <ul
          v-if="rows.length"
          class="w-full border-b-[1.5px] border-dashed border-(--fy-rule)"
        >
          <li
            v-for="(row, index) in rows"
            :key="index"
            v-bind="mark(row)"
            class="
              grid gap-x-6 gap-y-1 border-t-[1.5px] border-dashed
              border-(--fy-rule) py-4 text-[16.5px] leading-[1.55]
              text-(--fy-text)
              sm:grid-cols-[minmax(150px,1fr)_2fr]
            "
          >
            <template v-if="row.label">
              <strong class="text-sm font-bold text-(--fy-eyebrow)">{{ row.label }}</strong>
              <span>{{ row.value }}</span>
            </template>
            <span
              v-else
              class="sm:col-span-2"
            >{{ row.value }}</span>
          </li>
        </ul>

        <div
          v-if="specs?.length"
          class="
            grid w-full gap-4
            sm:grid-cols-2
          "
        >
          <article
            v-for="(spec, index) in specs"
            :key="index"
            v-bind="mark(spec)"
            class="
              flex flex-col gap-2 rounded-3xl border-[1.5px] border-dashed
              border-(--fy-rule) bg-(--fy-surface) p-6
            "
          >
            <p
              v-if="spec.label"
              class="
                self-start rounded-full bg-(--fy-chip) px-3 py-1 text-[13px]
                font-bold tracking-[0.16em] text-(--fy-eyebrow) uppercase
              "
            >
              {{ spec.label }}
            </p>
            <h3
              class="
                font-display text-[22px] leading-[1.15] font-bold
                text-(--fy-text)
              "
            >
              {{ spec.name }}
            </h3>
            <p
              v-if="spec.subtitle"
              class="text-[15.5px] leading-[1.55] text-(--fy-text-muted)"
            >
              {{ spec.subtitle }}
            </p>
            <dl
              v-if="spec.rows?.length"
              class="mt-1 flex flex-col"
            >
              <div
                v-for="(row, rowIndex) in spec.rows"
                :key="rowIndex"
                v-bind="mark(row)"
                class="
                  flex justify-between gap-4 border-t-[1.5px] border-dashed
                  border-(--fy-rule) py-2.5 text-[15.5px] leading-[1.5]
                "
              >
                <dt class="text-(--fy-text-muted)">
                  {{ row.label }}
                </dt>
                <dd class="text-end font-bold text-(--fy-text) tabular-nums">
                  {{ row.value }}
                </dd>
              </div>
            </dl>
          </article>
        </div>

        <p
          v-if="note && !shown"
          class="text-sm text-(--fy-text-muted)"
        >
          {{ note }}
        </p>

        <PageSectionVariantsEkfyseosfyteiasLink
          v-if="primary && ownLink(primary)"
          v-bind="primary.mark"
          :to="primary.to"
          look="ink"
          arrow
        >
          {{ primary.label }}
        </PageSectionVariantsEkfyseosfyteiasLink>
        <UButton
          v-else-if="primary"
          v-bind="primary.mark"
          :to="primary.to"
          :label="primary.label"
          :color="primary.color"
          :variant="primary.variant"
          :size="primary.size"
          :icon="primary.icon"
        />
      </div>
    </div>
  </section>
</template>
