<script lang="ts" setup>
/**
 * One field of a store's form (`PageSection/Element/Form`), by its block type:
 * its words, the control, and under it what is wrong with the answer.
 *
 * A date and a time are the browser's own fields, not Nuxt UI's: they open the
 * calendar and the clock a phone has, in the visitor's own way of writing them,
 * and take what is typed before the page is live. A question with its answers
 * in sight is a `fieldset` whose `legend` is the question.
 *
 * Every control comes with the form's own script, none with one of its own
 * (`Lazy…`): that one could arrive after the form is live and its button on, and
 * what was typed or picked meanwhile would show in the field and not be sent.
 *
 * A control is drawn with an empty `name` where Reka UI would add a hidden
 * native one beside it, unlabelled: the form is sent from its values.
 */
const props = defineProps<{
  type: string
  part: UiPart
  /** The form takes no answer, or is sending the one it has. */
  closed: boolean
  /** The shop's day, once the page is live: it is cached for longer than a day may last. */
  today?: string
}>()
const value = defineModel<StoreFormValue>()

const { t } = useStoreI18n('components/PageSection/Element/FormField')
const { $i18n } = useNuxtApp()
const mark = useBuilderMark()
const labelId = useId()

const name = computed(() => props.part.nodeId!)
const unnamed = () => $i18n.t('builder_canvas.unnamed')
const label = computed(() => (props.part.label as string | undefined) || unnamed())
const description = computed(() => props.part.description as string | undefined)
const required = computed(() => props.part.required === true)
const disabled = computed(() => props.closed || props.part.disabled === true)
/** The question is the `legend` of its answers, or the words of its own box. */
const named = computed(() => !['radio_group', 'checkbox_group', 'checkbox'].includes(props.type))

const text = computed({ get: () => value.value as string | undefined, set: next => value.value = next })
const number = computed({ get: () => value.value as number | null | undefined, set: next => value.value = next })
const stars = computed({ get: () => number.value ?? undefined, set: next => value.value = next })
const several = computed({ get: () => (value.value ?? []) as string[], set: next => value.value = next })
const ticked = computed({ get: () => value.value === true, set: next => value.value = next })

/** What the browser fills the field with by itself: said by what the field is for. */
const autocomplete = computed(() => (props.part.autocomplete ?? props.part.type) as string | undefined)
const longest = computed(() => longestAnswer(props))
const bounds = computed(() => storeFormBounds(props.part, props.today))

/** The browser's own parts of it: dark on a dark ground, a band's too, and no taller than a line of text. */
const PICKED = { base: 'dark:scheme-dark [&::-webkit-calendar-picker-indicator]:p-0 [&::-webkit-datetime-edit]:leading-5' }

/** That it must be answered is a word here, not a star. */
const LEGEND = { legend: 'mb-2 after:hidden', label: 'wrap-anywhere', description: 'whitespace-pre-line text-toned' }

/** An answer that need not be given can be taken back: none is a choice of its own in a list. */
const NONE = '@none'
/** On the editor's preview one with no words yet is there too, to be picked. */
const onCanvas = useBuilderSurface() === 'canvas'
const options = computed(() => (onCanvas ? (props.part.items ?? []) as UiPart[] : storeFormOptions(props.part)).map(({ nodeId, label, description, disabled }) =>
  ({ value: nodeId!, label: (label as string | undefined) || unnamed(), description: description as string | undefined, disabled: disabled === true })))
const listed = computed(() => required.value || !text.value ? options.value : [{ value: NONE, label: t('none') }, ...options.value])
const picked = computed({ get: () => text.value, set: next => text.value = next === NONE ? undefined : next })
</script>

<template>
  <UFormField
    :id="storeFormFieldId(name)"
    :name="name"
    :label="named ? label : undefined"
    :description="named ? description : undefined"
    :required="false"
    :ui="{ label: 'wrap-anywhere', description: 'whitespace-pre-line' }"
    v-bind="mark(part)"
  >
    <template
      v-if="named"
      #label
    >
      <span
        :id="labelId"
        :data-builder-text="mark.text('/label')"
      >{{ label }}</span>
      <!-- For the eye: the control itself tells a screen reader. -->
      <span
        v-if="required"
        aria-hidden="true"
        class="font-normal text-toned"
      > ({{ t('required') }})</span>
    </template>
    <template
      v-if="mark.onCanvas && named && description"
      #description
    >
      <span :data-builder-text="mark.text('/description')">{{ description }}</span>
    </template>

    <UInput
      v-if="type === 'input'"
      v-model="text"
      :type="(part.type as 'email' | 'tel' | 'url' | undefined) ?? 'text'"
      :autocomplete="autocomplete"
      :placeholder="(part.placeholder as string | undefined)"
      :maxlength="longest"
      :required="required"
      :disabled="disabled"
      class="w-full"
    />
    <UTextarea
      v-else-if="type === 'textarea'"
      v-model="text"
      :rows="(part.rows as number | undefined) ?? 4"
      :placeholder="(part.placeholder as string | undefined)"
      :maxlength="longest"
      :required="required"
      :disabled="disabled"
      autoresize
      class="w-full"
    />
    <UInput
      v-else-if="type === 'input_date' || type === 'input_time'"
      v-model="text"
      :type="type === 'input_date' ? 'date' : 'time'"
      :min="bounds.min"
      :max="bounds.max"
      :required="required"
      :disabled="disabled"
      :ui="PICKED"
      class="w-full"
    />
    <!-- What is typed stays as typed and is told what is wrong with it: the field would put the nearest number it takes in its place. -->
    <UInputNumber
      v-else-if="type === 'input_number'"
      v-model="number"
      :min="(part.min as number | undefined)"
      :max="(part.max as number | undefined)"
      :step="(part.step as number | undefined)"
      :step-snapping="false"
      allow-invalid
      disable-wheel-change
      :required="required"
      :disabled="disabled"
      class="w-full"
    />
    <USelect
      v-else-if="type === 'select'"
      v-model="picked"
      name=""
      :items="listed"
      :placeholder="(part.placeholder as string | undefined) || t('choose')"
      :required="required"
      :disabled="disabled"
      class="w-full"
    >
      <template
        v-if="mark.onCanvas"
        #item-label="{ item }"
      >
        <span
          v-if="(item as typeof listed[number]).value !== NONE"
          v-bind="mark({ nodeId: (item as typeof listed[number]).value })"
          :data-builder-text="mark.text('/label')"
        >{{ (item as typeof listed[number]).label }}</span>
        <template v-else>
          {{ (item as typeof listed[number]).label }}
        </template>
      </template>
    </USelect>
    <UInputRating
      v-else-if="type === 'input_rating'"
      v-model="stars"
      name=""
      :length="(part.length as number | undefined) ?? 5"
      :clearable="!required"
      :required="required"
      :disabled="disabled"
      :aria-labelledby="labelId"
      size="xl"
      :ui="{ root: 'max-w-full flex-wrap' }"
    />
    <template v-else-if="type === 'radio_group'">
      <URadioGroup
        v-model="text"
        name=""
        :items="options"
        :required="required"
        :disabled="disabled"
        :ui="LEGEND"
      >
        <template #legend>
          <PageSectionElementFormLegend
            :label="label"
            :description="description"
            :required="required ? t('required') : undefined"
          />
        </template>
        <template #label="{ item }">
          <span
            v-bind="mark({ nodeId: (item as typeof options[number]).value })"
            :data-builder-text="mark.text('/label')"
          >{{ (item as typeof options[number]).label }}</span>
        </template>
        <template
          v-if="mark.onCanvas"
          #description="{ item }"
        >
          <span
            v-if="(item as typeof options[number]).description"
            v-bind="mark({ nodeId: (item as typeof options[number]).value })"
            :data-builder-text="mark.text('/description')"
          >{{ (item as typeof options[number]).description }}</span>
        </template>
      </URadioGroup>
      <UButton
        v-if="!required && text"
        color="neutral"
        variant="link"
        size="sm"
        class="mt-1 px-0"
        :disabled="disabled"
        :label="t('clear')"
        :aria-label="`${t('clear')}: ${label}`"
        @click="() => { text = undefined }"
      />
    </template>
    <UCheckboxGroup
      v-else-if="type === 'checkbox_group'"
      v-model="several"
      name=""
      :items="options"
      :disabled="disabled"
      :ui="LEGEND"
    >
      <template #legend>
        <PageSectionElementFormLegend
          :label="label"
          :description="description"
          :required="required ? t('required') : undefined"
          spoken
        />
      </template>
      <template #label="{ item }">
        <span
          v-bind="mark({ nodeId: (item as typeof options[number]).value })"
          :data-builder-text="mark.text('/label')"
        >{{ (item as typeof options[number]).label }}</span>
      </template>
      <template
        v-if="mark.onCanvas"
        #description="{ item }"
      >
        <span
          v-if="(item as typeof options[number]).description"
          v-bind="mark({ nodeId: (item as typeof options[number]).value })"
          :data-builder-text="mark.text('/description')"
        >{{ (item as typeof options[number]).description }}</span>
      </template>
    </UCheckboxGroup>
    <UCheckbox
      v-else-if="type === 'checkbox'"
      v-model="ticked"
      name=""
      :description="description"
      :required="required"
      :disabled="disabled"
      :ui="{ label: `
        wrap-anywhere
        after:hidden
      `,
             description: `whitespace-pre-line text-toned` }"
    >
      <template #label>
        <span
          v-if="mark.onCanvas"
          :data-builder-text="mark.text('/label')"
        >{{ label }}</span>
        <template v-else>
          {{ label }}
        </template>
        <span
          v-if="required"
          aria-hidden="true"
          class="font-normal text-toned"
        > ({{ t('required') }})</span>
      </template>
      <template
        v-if="mark.onCanvas && description"
        #description
      >
        <span :data-builder-text="mark.text('/description')">{{ description }}</span>
      </template>
    </UCheckbox>
  </UFormField>
</template>

<i18n lang="yaml">
el:
  required: υποχρεωτικό
  choose: Διάλεξε
  none: Καμία επιλογή
  clear: Καθαρισμός
en:
  required: required
  choose: Choose
  none: None
  clear: Clear
</i18n>
