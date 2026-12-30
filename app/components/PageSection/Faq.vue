<script lang="ts" setup>
import type { AccordionItem } from '@nuxt/ui'

/**
 * The questions a store answers before it is asked.
 *
 * The section owns the canonical Q&A data, so it also emits the
 * `FAQPage` structured data — nothing else on the page knows the
 * answers.
 *
 * Two columns on a desk, as the design sets it: the heading and where
 * to turn when the answer is not here on the left, the questions on the
 * right; one column on a phone. The heading is the band's own, so it
 * stays the page's next h2 — only its place differs from the other
 * bands'. The first answer starts open, so the band shows what it holds.
 *
 * The link to the contact page is the `contactButton` part
 * (`useButtonElement`): it stays the sentence's own link, in the text's
 * place, while the merchant sets nothing of it that shows (a colour, a style,
 * a size, an icon, a picture, a width); how it opens is the link's as well.
 * The sentence is the part's: hide the part and the whole sentence goes, so
 * no text is left that points nowhere. A subheading takes the sentence's
 * place.
 */
const props = defineProps<{
  heading?: string
  subheading?: string
  items?: Array<{ question: string, answer: string, nodeId?: string }>
  multiple?: boolean
  surface?: 'default' | 'muted'
  /** The `contactButton` part (`faq`'s `static`). */
  contactButton?: ButtonElementProps
}>()

const { t } = useStoreI18n('components/PageSection/Faq')
const mark = useBuilderMark()
const localePath = useLocalePath()
const chatEnabled = useStoreFeature('chatWidget')
const buttonElement = useButtonElement()
useFoundBeforeHydration()

const contact = computed(() => buttonElement(
  props.contactButton,
  { color: 'neutral', variant: 'link', size: 'md' },
  { label: t('contact'), to: localePath('contact') },
))

/** What the merchant set of it besides, that shows: how it opens (`target`, `rel`) and what is off or empty do not. */
const dressed = computed(() => Object.entries(contact.value?.more ?? {}).some(([name, value]) => name !== 'target' && name !== 'rel' && (value === true || hasContent(value))))

/** The sentence's own link: the merchant set nothing of it that shows, and it leads somewhere. */
const ownLink = computed(() => !!contact.value && contact.value.ownLook && contact.value.ownSize && !contact.value.icon && !contact.value.action && !dressed.value)

/** How that link opens, as the button would. */
const linkTo = useLinkTo()
const opening = computed(() => {
  const { target, rel } = contact.value?.more ?? {}
  return settingProps('button', { target, rel }, { linkTo, avatarPicture: undefined, slots: new Set() })
})

/**
 * On the editor's preview the question that is picked opens, as the canvas
 * keeps a press on it from the accordion: its answer is typed over there.
 */
const opened = ref(['0'])
const openOnCanvas = computed(() => mark.onCanvas && {
  'modelValue': props.multiple ? opened.value : opened.value[0] ?? '',
  'onUpdate:modelValue': (value: string | string[] | undefined) => {
    opened.value = [value ?? []].flat()
  },
})
if (mark.onCanvas) {
  watch([useBuilderCanvasSelection(), () => props.items], ([pick, items]) => {
    const at = pick ? (items ?? []).findIndex(({ nodeId }) => nodeId === pick.node) : -1
    if (at >= 0) opened.value = props.multiple ? [...new Set([...opened.value, String(at)])] : [String(at)]
  }, { immediate: true })
}

const accordionItems = computed<AccordionItem[]>(() =>
  (props.items ?? []).map(item => ({
    label: item.question,
    content: item.answer,
  })),
)

useSchemaOrg(
  computed(() =>
    (props.items ?? []).map(item =>
      defineQuestion({ name: item.question, acceptedAnswer: item.answer }),
    ),
  ),
)
</script>

<template>
  <PageSectionBand
    v-if="accordionItems.length"
    :surface="surface"
  >
    <template #header>
      <!-- The heading lives in the grid below, beside the questions. -->
    </template>

    <div
      class="
        grid gap-5
        lg:grid-cols-[1fr_1.4fr] lg:gap-16
      "
    >
      <div class="flex min-w-0 flex-col gap-3">
        <h2
          :data-builder-text="mark.text('/heading')"
          class="
            font-display text-[1.75rem]/[1.1] font-bold tracking-[-0.02em]
            text-balance text-highlighted
            lg:text-[2.5rem]/[1.1]
          "
        >
          {{ heading || t('heading') }}
        </h2>
        <p
          v-if="subheading"
          :data-builder-text="mark.text('/subheading')"
          class="text-muted"
        >
          {{ subheading }}
        </p>
        <i18n-t
          v-else-if="contact"
          :keypath="chatEnabled ? 'help_chat' : 'help'"
          tag="p"
          class="text-muted"
        >
          <template #contact>
            <ULink
              v-if="ownLink"
              v-bind="{ ...contact.mark, ...opening }"
              :data-builder-text="mark.text('/label')"
              :to="contact.to"
              class="
                font-semibold wrap-anywhere text-highlighted underline
                underline-offset-4
                hover:text-toned
              "
            >
              {{ contact.label }}
            </ULink>
            <PageSectionButton
              v-else
              :button="contact"
            />
          </template>
        </i18n-t>
      </div>

      <UAccordion
        v-bind="{ ...mark.items(items ?? []), ...openOnCanvas }"
        :items="accordionItems"
        :type="multiple ? 'multiple' : 'single'"
        :default-value="multiple ? ['0'] : '0'"
        :unmount-on-hide="false"
        class="min-w-0 border-t border-default"
        :ui="{
          item: 'border-b border-default',
          trigger: 'gap-3 py-5 text-start',
          label: `
            min-w-0 text-[1.0625rem] font-bold text-pretty text-highlighted
          `,
          body: 'pb-5 text-pretty text-muted',
        }"
      >
        <template
          v-if="mark.onCanvas"
          #default="{ item }"
        >
          <span :data-builder-text="mark.text('/question')">{{ item.label }}</span>
        </template>
        <template
          v-if="mark.onCanvas"
          #body="{ item }"
        >
          <span :data-builder-text="mark.text('/answer')">{{ item.content }}</span>
        </template>
        <template #trailing="{ open }">
          <UIcon
            :name="open ? 'i-heroicons-minus' : 'i-heroicons-plus'"
            class="ms-auto size-5 shrink-0 text-highlighted"
          />
        </template>
      </UAccordion>
    </div>
  </PageSectionBand>
</template>

<i18n lang="yaml">
el:
  heading: Συχνές ερωτήσεις
  help: 'Δεν το βρίσκεις; {contact}.'
  help_chat: 'Δεν το βρίσκεις; {contact} ή ρώτα τον βοηθό αγορών.'
  contact: Επικοινώνησε μαζί μας
en:
  heading: Frequently asked
  help: "Can't find it? {contact}."
  help_chat: "Can't find it? {contact} or ask the shopping assistant."
  contact: Contact us
</i18n>
