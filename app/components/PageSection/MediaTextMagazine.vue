<script lang="ts" setup>
/**
 * `media_text` in its magazine look (`look: 'magazine'`), every design: the
 * photograph with its caption under it, the heading in large display type, the
 * body as paragraphs and the bullets as rows between dashed rules. A bullet
 * with a title, or written `Label: value`, prints its label beside its value.
 * With the picture under the text the heading keeps its place on the left. One
 * shown whole (`imageFit`) stands on the band's own ground, as in the usual look.
 *
 * The caption is the `note`. Where it is also the picture's description (the
 * picture has none of its own), it is hidden from assistive technology, which
 * would read it twice. `decor` belongs to the usual look and draws nothing here.
 */
// The section hands over every setting it has; the ones this look does not
// draw must not fall through onto the band as DOM attributes.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  eyebrow?: string
  heading?: string
  body?: string
  emphasis?: string
  note?: string
  bullets?: Array<{ title?: string, text: string, icon?: string, nodeId?: string }>
  specs?: Array<{
    nodeId?: string
    label?: string
    name: string
    subtitle?: string
    rows?: Array<{ label: string, value: string, nodeId?: string }>
  }>
  image?: ImageElementProps
  imagePosition?: 'left' | 'right'
  imageBelow?: boolean
  imageFit?: 'whole'
  primaryButton?: ButtonElementProps
  buttons?: ButtonElementProps[]
  surface?: BandGround
}>()

const mark = useBuilderMark()
const imageElement = useImageElement()
const buttonElement = useButtonElement()

const picture = computed(() => imageElement(props.image))
const shown = computed(() => imagePartShown(picture.value, false))

/** The picture's description, else its caption, else the heading. */
const alt = computed(() => imagePartAlt(picture.value, shown.value, props.note || props.heading || ''))

const primary = computed(() => buttonElement(props.primaryButton, { color: 'neutral', variant: 'solid', size: 'xl' }))
const MORE: ButtonElementLook = { color: 'neutral', variant: 'outline', size: 'xl' }
const more = computed(() => (props.buttons ?? []).flatMap(part => buttonElement(part, MORE) ?? []))

const whole = computed(() => props.imageFit === 'whole')

const paragraphs = computed(() => emphasisParagraphs(props.body ?? '', props.emphasis))

/** The picture in its usual place: beside the text only from about 1040 px, later than in the usual look, so whole or cropped it takes these sizes there. */
const USUAL = { width: 960, height: 720, fit: 'cover', sizes: 'xs:100vw sm:100vw md:100vw lg:100vw xl:640px' }

/** A bullet's title and its text, or `Label: value` as its two halves; one with neither is all value. */
const rows = computed(() => (props.bullets ?? []).map(({ title, text, icon, nodeId }) => {
  const at = title ? -1 : text.indexOf(': ')
  return at === -1
    ? { nodeId, icon, label: title ?? '', value: text, split: false }
    : { nodeId, icon, label: text.slice(0, at), value: text.slice(at + 2), split: true }
}))
</script>

<template>
  <PageSectionBandMagazine :surface="surface">
    <div
      class="grid items-center gap-x-18 gap-y-12"
      :class="shown && !imageBelow
        ? 'grid-cols-[repeat(auto-fit,minmax(min(460px,100%),1fr))]'
        : 'grid-cols-1'"
    >
      <figure
        v-if="shown"
        class="flex flex-col gap-3"
        :class="imageBelow ? 'order-last' : imagePosition === 'right' && `
          lg:order-2
        `"
      >
        <ImgWithFallback
          v-bind="{ ...picture?.mark, ...USUAL, ...pictureBox(shown, whole, imageBelow), ...(!imageBelow && { sizes: USUAL.sizes }) }"
          :src="shown.path"
          :alt="alt"
          class="block rounded-[28px]"
          :class="whole ? 'h-auto max-w-full' : [`
            w-full bg-elevated object-cover
          `, imageBelow ? 'aspect-video' : 'aspect-4/3']"
          densities="x1 x2"
          loading="lazy"
        />
        <figcaption
          v-if="note"
          :data-builder-text="mark.text('/note')"
          :aria-hidden="alt === note && !mark.onCanvas ? 'true' : undefined"
          class="text-sm text-muted"
        >
          {{ note }}
        </figcaption>
      </figure>

      <div class="flex flex-col items-start gap-5">
        <PageSectionEyebrow
          v-if="eyebrow"
          :data-builder-text="mark.text('/eyebrow')"
          :text="eyebrow"
          class="text-muted"
        />
        <PageSectionHeadline
          v-if="heading"
          :data-builder-text="mark.text('/heading')"
          :text="heading"
        />

        <p
          v-for="(parts, index) in paragraphs"
          :key="index"
          :data-builder-text="mark.text('/body')"
          class="text-lg/relaxed text-pretty whitespace-pre-line text-muted"
        >
          <template
            v-for="(part, partIndex) in parts"
            :key="partIndex"
          >
            <strong
              v-if="part.strong"
              class="font-bold text-highlighted"
            >{{ part.text }}</strong>
            <template v-else>
              {{ part.text }}
            </template>
          </template>
        </p>

        <ul
          v-if="rows.length"
          class="w-full border-b-[1.5px] border-dashed border-current/30"
        >
          <li
            v-for="(row, index) in rows"
            :key="index"
            v-bind="mark(row)"
            class="
              grid gap-x-6 gap-y-1 border-t-[1.5px] border-dashed
              border-current/30 py-4 text-base/relaxed
              sm:grid-cols-[minmax(150px,1fr)_2fr]
            "
          >
            <strong
              v-if="row.label"
              :data-builder-text="mark.text(row.split ? '/text' : '/title')"
              class="text-sm font-bold"
            ><UIcon
              v-if="row.icon"
              :name="row.icon"
              class="me-2 inline-block size-5 align-[-0.3em]"
            />{{ row.label }}</strong>
            <span
              :data-builder-text="mark.text('/text')"
              :class="!row.label && 'sm:col-span-2'"
            ><UIcon
              v-if="row.icon && !row.label"
              :name="row.icon"
              class="me-2 inline-block size-5 align-[-0.3em]"
            />{{ row.value }}</span>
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
              border-current/30 p-6
            "
            :class="BAND_CARD"
          >
            <PageSectionEyebrow
              v-if="spec.label"
              :data-builder-text="mark.text('/label')"
              :text="spec.label"
              class="text-muted"
            />
            <h3
              :data-builder-text="mark.text('/name')"
              class="
                font-display text-[22px] leading-[1.15] font-bold
                text-highlighted
              "
            >
              {{ spec.name }}
            </h3>
            <p
              v-if="spec.subtitle"
              :data-builder-text="mark.text('/subtitle')"
              class="text-[15.5px]/relaxed text-muted"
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
                  border-current/30 py-2.5 text-[15.5px]/normal
                "
              >
                <dt
                  :data-builder-text="mark.text('/label')"
                  class="text-muted"
                >
                  {{ row.label }}
                </dt>
                <dd
                  :data-builder-text="mark.text('/value')"
                  class="text-end font-bold text-highlighted tabular-nums"
                >
                  {{ row.value }}
                </dd>
              </div>
            </dl>
          </article>
        </div>

        <p
          v-if="note && !shown"
          :data-builder-text="mark.text('/note')"
          class="text-sm text-muted"
        >
          {{ note }}
        </p>

        <div
          v-if="primary || more.length"
          class="flex flex-wrap items-center gap-3"
        >
          <PageSectionButton
            v-if="primary"
            :button="primary"
            :trailing-icon="primary.arrow ? 'i-lucide:arrow-right' : undefined"
          />
          <PageSectionButton
            v-for="(button, idx) in more"
            :key="idx"
            :button="button"
          />
        </div>
      </div>
    </div>
  </PageSectionBandMagazine>
</template>
