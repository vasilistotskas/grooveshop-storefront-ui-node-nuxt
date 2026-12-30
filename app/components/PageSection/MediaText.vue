<script lang="ts" setup>
/**
 * A picture on one side, the argument on the other, or under it
 * (`imageBelow`), the argument then centred above it.
 *
 * The picture is cropped to the section's shape, unless `imageFit: 'whole'`
 * keeps all of it, on the section's own ground: a crop cuts the words off a
 * diagram, and one is often a drawing on nothing, which a box behind it frames.
 *
 * `emphasis` is a SUBSTRING of `body` set in the emphasis weight rather
 * than an HTML prop: the body renders as text, so one bold phrase can
 * never become an injection surface.
 *
 * `bullets` and `specs` fill the side that carries no image: a
 * checklist (a bullet with a title and an icon of its own reads as a
 * feature), or the comparison cards a technical page argues with.
 *
 * `look: 'magazine'` draws the same parts as `PageSection/MediaTextMagazine`.
 */
const props = defineProps<{
  eyebrow?: string
  heading?: string
  body?: string
  /** The phrase inside `body` to set in the emphasis weight. */
  emphasis?: string
  /** A footnote under the body. */
  note?: string
  bullets?: Array<{ title?: string, text: string, icon?: string, nodeId?: string }>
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
  imageBelow?: boolean
  imageFit?: 'whole'
  /** The `button` part (`media_text`'s `static`). */
  primaryButton?: ButtonElementProps
  /** More buttons beside it. */
  buttons?: ButtonElementProps[]
  decor?: 'none' | 'orbs' | 'gradient'
  surface?: 'default' | 'muted' | 'soft'
  look?: 'magazine'
}>()

const mark = useBuilderMark()
const imageElement = useImageElement()
const buttonElement = useButtonElement()

const imageFirst = computed(() => props.imagePosition !== 'right')
const whole = computed(() => props.imageFit === 'whole')

const picture = computed(() => imageElement(props.image))
const shown = computed(() => imagePartShown(picture.value, false))

/** The picture's description, else the heading. */
const alt = computed(() => imagePartAlt(picture.value, shown.value, props.heading || ''))

const primary = computed(() => buttonElement(props.primaryButton, { color: 'secondary', variant: 'solid', size: 'lg' }))
const MORE: ButtonElementLook = { color: 'secondary', variant: 'outline', size: 'lg' }
const more = computed(() => (props.buttons ?? []).flatMap(part => buttonElement(part, MORE) ?? []))

const bodyParts = computed(() => emphasisParts(props.body ?? '', props.emphasis))
</script>

<template>
  <PageSectionMediaTextMagazine
    v-if="look === 'magazine' && (heading || body || shown)"
    v-bind="props"
  />
  <PageSectionBand
    v-else-if="heading || body || shown"
    :surface="surface"
  >
    <!-- `overflow-hidden` is load-bearing, not tidiness: the decor
         below is an absolutely-positioned circle that hangs past this
         box on purpose, and with nothing clipping it the DOCUMENT gets
         wider. It scrolled a 390px phone sideways to 454px. -->
    <div
      class="
        relative grid items-center gap-8 overflow-hidden
        md:gap-12
      "
      :class="!imageBelow && 'md:grid-cols-2'"
    >
      <div
        v-if="decor === 'orbs'"
        aria-hidden="true"
        class="
          absolute -top-20 -right-20 -z-10 size-64 rounded-full bg-secondary/15
          blur-3xl
        "
      />
      <div
        v-else-if="decor === 'gradient'"
        aria-hidden="true"
        class="
          absolute inset-0 -z-10 rounded-xl bg-linear-to-b from-primary/10
          to-transparent
        "
      />

      <ImgWithFallback
        v-if="shown"
        v-bind="{ ...picture?.mark, ...(pictureBox(shown, whole, imageBelow) ?? { width: 720, height: 540, fit: 'cover' }) }"
        :src="shown.path"
        :alt="alt"
        class="rounded-xl"
        :class="[
          whole ? 'mx-auto h-auto max-w-full' : [`
            w-full bg-elevated object-cover
          `, imageBelow ? 'aspect-video h-auto' : `
            h-64
            md:h-96
          `],
          imageBelow ? 'order-last' : imageFirst ? '' : 'md:order-2',
        ]"
        loading="lazy"
      />

      <div
        class="flex min-w-0 flex-col gap-4"
        :class="imageBelow ? 'mx-auto max-w-3xl items-center text-center' : imageFirst ? '' : `
          md:order-1
        `"
      >
        <p
          v-if="eyebrow"
          :data-builder-text="mark.text('/eyebrow')"
          class="text-xs font-medium tracking-wide text-muted uppercase"
        >
          {{ eyebrow }}
        </p>

        <h2
          v-if="heading"
          :data-builder-text="mark.text('/heading')"
          class="
            font-display text-2xl font-semibold tracking-tight text-balance
            text-highlighted
            md:text-3xl
          "
        >
          {{ heading }}
        </h2>

        <p
          v-if="body"
          :data-builder-text="mark.text('/body')"
          class="text-pretty whitespace-pre-line text-muted"
        >
          <template
            v-for="(part, idx) in bodyParts"
            :key="idx"
          >
            <strong
              v-if="part.strong"
              class="font-semibold text-highlighted"
            >{{ part.text }}</strong>
            <template v-else>
              {{ part.text }}
            </template>
          </template>
        </p>

        <ul
          v-if="bullets?.length"
          class="flex flex-col gap-2"
          :class="imageBelow && 'text-start'"
        >
          <li
            v-for="(bullet, idx) in bullets"
            :key="idx"
            v-bind="mark(bullet)"
            class="flex items-start gap-2 text-sm text-default"
          >
            <UIcon
              :name="bullet.icon || 'i-heroicons-check-circle'"
              class="mt-0.5 size-5 shrink-0 text-secondary"
            />
            <span
              :data-builder-text="mark.text('/text')"
              class="min-w-0"
            >
              <strong
                v-if="bullet.title"
                :data-builder-text="mark.text('/title')"
                class="block font-semibold text-highlighted"
              >{{ bullet.title }}</strong>
              {{ bullet.text }}
            </span>
          </li>
        </ul>

        <div
          v-if="specs?.length"
          class="
            grid gap-4
            sm:grid-cols-2
          "
          :class="imageBelow && 'w-full text-start'"
        >
          <UCard
            v-for="(spec, idx) in specs"
            :key="idx"
            v-bind="mark(spec)"
            variant="subtle"
            :ui="{ body: 'flex flex-col gap-2' }"
          >
            <UBadge
              v-if="spec.label"
              :label="spec.label"
              color="secondary"
              variant="subtle"
              size="sm"
              class="h-auto max-w-full self-start"
              :ui="{ label: 'wrap-anywhere whitespace-normal' }"
            >
              <template
                v-if="mark.onCanvas"
                #default="{ ui }"
              >
                <span
                  :data-builder-text="mark.text('/label')"
                  data-slot="label"
                  :class="ui.label({ class: 'wrap-anywhere whitespace-normal' })"
                >{{ spec.label }}</span>
              </template>
            </UBadge>
            <p
              :data-builder-text="mark.text('/name')"
              class="font-display font-semibold text-highlighted"
            >
              {{ spec.name }}
            </p>
            <p
              v-if="spec.subtitle"
              :data-builder-text="mark.text('/subtitle')"
              class="text-sm text-muted"
            >
              {{ spec.subtitle }}
            </p>
            <dl
              v-if="spec.rows?.length"
              class="flex flex-col gap-1 text-sm"
            >
              <div
                v-for="(row, rowIdx) in spec.rows"
                :key="rowIdx"
                v-bind="mark(row)"
                class="flex justify-between gap-3 border-t border-default pt-1"
              >
                <dt
                  :data-builder-text="mark.text('/label')"
                  class="min-w-0 text-muted"
                >
                  {{ row.label }}
                </dt>
                <dd
                  :data-builder-text="mark.text('/value')"
                  class="min-w-0 font-mono text-highlighted tabular-nums"
                >
                  {{ row.value }}
                </dd>
              </div>
            </dl>
          </UCard>
        </div>

        <p
          v-if="note"
          :data-builder-text="mark.text('/note')"
          class="text-xs text-muted"
        >
          {{ note }}
        </p>

        <div
          v-if="primary || more.length"
          class="mt-1 flex flex-wrap items-center gap-3"
          :class="imageBelow && 'justify-center'"
        >
          <PageSectionButton
            v-if="primary"
            :button="primary"
          />
          <PageSectionButton
            v-for="(button, idx) in more"
            :key="idx"
            :button="button"
          />
        </div>
      </div>
    </div>
  </PageSectionBand>
</template>
